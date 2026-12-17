import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { isRole, type Role } from "@/domain/identity/roles";
import { getAuth } from "@/server/auth/auth";

export type Actor = {
  id: string;
  name: string;
  username: string;
  role: Role;
  mustChangePassword: boolean;
};

export async function getActorFromHeaders(requestHeaders: Headers): Promise<Actor | null> {
  const session = await getAuth().api.getSession({ headers: requestHeaders });

  if (!session) {
    return null;
  }

  const user = session.user as typeof session.user & {
    username?: string;
    role?: unknown;
    status?: unknown;
    mustChangePassword?: unknown;
  };

  if (user.status !== "active" || !isRole(user.role)) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    username: user.username ?? "",
    role: user.role,
    mustChangePassword: user.mustChangePassword === true,
  };
}

export async function requireActor(
  options: { allowPasswordChange?: boolean } = {},
): Promise<Actor> {
  const actor = await getActorFromHeaders(await headers());

  if (!actor) {
    redirect("/login");
  }

  if (actor.mustChangePassword && !options.allowPasswordChange) {
    redirect("/change-password");
  }

  return actor;
}
