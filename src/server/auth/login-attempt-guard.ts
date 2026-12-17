import "server-only";

import type { Db, Document } from "mongodb";

import { LoginAttemptGuard } from "@/features/auth/lib/login-attempt-guard";
import { getAuthEnv } from "@/server/config/env";
import { getMongoDatabase } from "@/server/database/mongo";

const LOGIN_ATTEMPTS_COLLECTION = "authLoginAttempts";
let loginAttemptIndexPromise: Promise<void> | null = null;

type LoginAttemptDocument = {
  _id: string;
  attempts: number;
  windowStartedAt: Date;
  expiresAt: Date;
  allowed?: boolean;
};

export async function connectLoginAttemptGuard(): Promise<LoginAttemptGuard> {
  const { BETTER_AUTH_SECRET } = getAuthEnv();
  const database = await getMongoDatabase();
  return new LoginAttemptGuard(BETTER_AUTH_SECRET, new MongoLoginAttemptStore(database));
}

export { LoginAttemptGuard } from "@/features/auth/lib/login-attempt-guard";

class MongoLoginAttemptStore {
  constructor(private readonly database: Db) {}

  async consume(key: string, now: Date, limit: number, windowMs: number): Promise<boolean> {
    await this.ensureIndexes();
    const cutoff = new Date(now.getTime() - windowMs);
    const collection = this.database.collection<LoginAttemptDocument>(
      LOGIN_ATTEMPTS_COLLECTION,
    );
    const result = await collection.findOneAndUpdate(
      { _id: key },
      [
        {
          $set: {
            __inWindow: { $gt: ["$windowStartedAt", cutoff] },
          },
        },
        {
          $set: {
            allowed: {
              $cond: ["$__inWindow", { $lt: [{ $ifNull: ["$attempts", 0] }, limit] }, true],
            },
            attempts: {
              $cond: [
                "$__inWindow",
                {
                  $cond: [
                    { $lt: [{ $ifNull: ["$attempts", 0] }, limit] },
                    { $add: [{ $ifNull: ["$attempts", 0] }, 1] },
                    { $ifNull: ["$attempts", 0] },
                  ],
                },
                1,
              ],
            },
            windowStartedAt: { $cond: ["$__inWindow", "$windowStartedAt", now] },
          },
        },
        {
          $set: {
            expiresAt: {
              $dateAdd: {
                startDate: "$windowStartedAt",
                unit: "millisecond",
                amount: windowMs,
              },
            },
          },
        },
        { $unset: "__inWindow" },
      ] as Document[],
      { upsert: true, returnDocument: "after", projection: { allowed: 1 } },
    );
    return result?.allowed === true;
  }

  async reset(key: string): Promise<void> {
    await this.database
      .collection<LoginAttemptDocument>(LOGIN_ATTEMPTS_COLLECTION)
      .deleteOne({ _id: key });
  }

  private async ensureIndexes(): Promise<void> {
    loginAttemptIndexPromise ??= this.database
      .collection(LOGIN_ATTEMPTS_COLLECTION)
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "auth_login_attempts_ttl" })
      .then(() => undefined)
      .catch((error: unknown) => {
        loginAttemptIndexPromise = null;
        throw error;
      });
    await loginAttemptIndexPromise;
  }
}
