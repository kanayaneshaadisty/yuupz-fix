import { toNextJsHandler } from "better-auth/next-js";

import { getAuth } from "@/server/auth/auth";
import {
  connectLoginAttemptGuard,
  type LoginAttemptGuard,
} from "@/server/auth/login-attempt-guard";
import { getActorFromHeaders } from "@/server/auth/get-actor";
import { recordAuthEvent } from "@/server/audit/record-auth-event";
import { failureResponse } from "@/server/http/api-response";
import { isResponse, readJson } from "@/server/http/request";

type AuthMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type AuthHandlers = ReturnType<typeof toNextJsHandler>;

function preserveHeaders(upstream: Response) {
  const headers = new Headers(upstream.headers);
  const getSetCookie = (upstream.headers as Headers & { getSetCookie?: () => string[] })
    .getSetCookie;
  const cookies = getSetCookie?.call(upstream.headers) ?? [];

  headers.delete("set-cookie");
  headers.delete("content-length");
  headers.delete("content-encoding");
  headers.set("Cache-Control", "no-store");

  return { headers, cookies };
}

function safeResponse(body: unknown, upstream: Response) {
  const { headers, cookies } = preserveHeaders(upstream);
  const response = Response.json(body, { status: upstream.status, headers });

  for (const cookie of cookies) {
    response.headers.append("set-cookie", cookie);
  }

  return response;
}

async function sanitizeAuthResponse(request: Request, upstream: Response) {
  const path = new URL(request.url).pathname;

  if (request.method === "POST" && path.endsWith("/sign-in/username")) {
    if (!upstream.ok) {
      const isRateLimited = upstream.status === 429;

      return safeResponse(
        {
          success: false,
          code: isRateLimited ? "RATE_LIMITED" : "AUTH_FAILED",
          message: isRateLimited
            ? "Too many sign-in attempts. Please wait and try again."
            : "The school ID or password is incorrect.",
        },
        upstream,
      );
    }

    return safeResponse({ success: true, message: "Signed in." }, upstream);
  }

  if (request.method === "GET" && path.endsWith("/get-session")) {
    const payload = (await upstream
      .clone()
      .json()
      .catch(() => null)) as {
      session?: { expiresAt?: string | Date } | null;
      user?: {
        id?: string;
        name?: string;
        username?: string;
        role?: string;
        status?: string;
        mustChangePassword?: boolean;
      } | null;
    } | null;

    if (!payload?.session || !payload.user) {
      return safeResponse(null, upstream);
    }

    return safeResponse(
      {
        session: { expiresAt: payload.session.expiresAt },
        user: {
          id: payload.user.id,
          name: payload.user.name,
          username: payload.user.username,
          role: payload.user.role,
          status: payload.user.status,
          mustChangePassword: payload.user.mustChangePassword,
        },
      },
      upstream,
    );
  }

  return upstream;
}

async function handle(request: Request, method: AuthMethod): Promise<Response> {
  const path = new URL(request.url).pathname;
  const isUsernameSignIn = request.method === "POST" && path.endsWith("/sign-in/username");
  const isSignOut = request.method === "POST" && path.endsWith("/sign-out");
  let authRequest = request;
  let loginGuard: LoginAttemptGuard | null = null;
  let identifier = "";
  let logoutActorId: string | null = null;

  if (isUsernameSignIn) {
    const body = await readJson(request);
    if (isResponse(body)) return body;
    const payload = body as { username?: unknown } | null;
    identifier = typeof payload?.username === "string" ? payload.username : "";

    const headers = new Headers(request.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    authRequest = new Request(request.url, {
      method: request.method,
      headers,
      body: JSON.stringify(body),
      signal: request.signal,
    });

    if (identifier.trim()) {
      loginGuard = await connectLoginAttemptGuard();
      if (!(await loginGuard.consume(identifier))) {
        return failureResponse(
          {
            code: "LOGIN_RATE_LIMIT_EXCEEDED",
            message: "Terlalu banyak percobaan masuk. Silakan coba lagi beberapa saat.",
          },
          429,
        );
      }
    }
  }

  if (isSignOut) {
    logoutActorId = (await getActorFromHeaders(request.headers))?.id ?? null;
  }

  const handlers: AuthHandlers = toNextJsHandler(getAuth());
  const upstream = await handlers[method](authRequest);

  if (isUsernameSignIn && upstream.ok) {
    if (loginGuard) await loginGuard.reset(identifier);
    const payload = (await upstream
      .clone()
      .json()
      .catch(() => null)) as {
      user?: { id?: unknown };
    } | null;
    const actorId = payload?.user?.id;
    if (typeof actorId === "string") {
      await recordAuthEvent(actorId, "auth.login", "auth_session");
    }
  }

  if (isSignOut && upstream.ok && logoutActorId) {
    await recordAuthEvent(logoutActorId, "auth.logout", "auth_session");
  }

  return sanitizeAuthResponse(authRequest, upstream);
}

export const GET = (request: Request) => handle(request, "GET");
export const POST = (request: Request) => handle(request, "POST");
export const PATCH = (request: Request) => handle(request, "PATCH");
export const PUT = (request: Request) => handle(request, "PUT");
export const DELETE = (request: Request) => handle(request, "DELETE");
