import "server-only";

import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";
import { ObjectId } from "mongodb";

import { getAuthEnv } from "@/server/config/env";
import { getMongoClient, getMongoDatabaseForAdapter } from "@/server/database/mongo";

function getTrustedOrigins(baseURL: string): string[] {
  const base = new URL(baseURL);
  const origins = new Set([base.origin]);
  const localPort = process.env.YUUPZ_LOCAL_PORT;
  const effectivePort = base.port || (base.protocol === "https:" ? "443" : "80");
  const isLoopbackHost = base.hostname === "localhost" || base.hostname === "127.0.0.1";

  if (process.env.NODE_ENV === "development" && localPort === effectivePort && isLoopbackHost) {
    const loopbackAlias = new URL(base);
    loopbackAlias.hostname = base.hostname === "localhost" ? "127.0.0.1" : "localhost";
    origins.add(loopbackAlias.origin);
  }

  return [...origins];
}

function createAuth() {
  const { BETTER_AUTH_SECRET, BETTER_AUTH_URL } = getAuthEnv();
  const client = getMongoClient();
  const database = getMongoDatabaseForAdapter();

  return betterAuth({
    appName: "Yuupz LMS",
    baseURL: BETTER_AUTH_URL,
    trustedOrigins: getTrustedOrigins(BETTER_AUTH_URL),
    secret: BETTER_AUTH_SECRET,
    database: mongodbAdapter(database, { client, transaction: true }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 72,
    },
    user: {
      changeEmail: { enabled: false },
      deleteUser: { enabled: false },
      additionalFields: {
        role: {
          type: "string",
          required: true,
          input: false,
          defaultValue: "student",
        },
        status: {
          type: "string",
          required: true,
          input: false,
          defaultValue: "inactive",
        },
        mustChangePassword: {
          type: "boolean",
          required: true,
          input: false,
          defaultValue: true,
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24,
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 2_500,
      storage: "database",
      customRules: {
        "/sign-in/username": { window: 60, max: 2_500 },
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            if (!ObjectId.isValid(session.userId)) {
              return false;
            }

            const user = await database
              .collection("user")
              .findOne({ _id: new ObjectId(session.userId) }, { projection: { status: 1 } });

            return user?.status === "active";
          },
        },
      },
    },
    plugins: [
      username({
        minUsernameLength: 1,
        maxUsernameLength: 64,
        immutableUsername: true,
        displayUsername: false,
        usernameNormalization: (value) => value.trim().toLowerCase(),
        usernameValidator: (value) => /^[a-z0-9][a-z0-9._-]{0,63}$/i.test(value),
      }),
    ],
    disabledPaths: [
      "/sign-up/email",
      "/sign-in/email",
      "/is-username-available",
      "/update-user",
      "/delete-user",
      "/change-email",
      "/send-verification-email",
      "/verify-email",
    ],
  });
}

type AuthGlobal = typeof globalThis & {
  __yuupzAuth?: ReturnType<typeof createAuth>;
};

const authGlobal = globalThis as AuthGlobal;

export function getAuth(): ReturnType<typeof createAuth> {
  if (authGlobal.__yuupzAuth) {
    return authGlobal.__yuupzAuth;
  }

  const auth = createAuth();

  authGlobal.__yuupzAuth = auth;
  return auth;
}
