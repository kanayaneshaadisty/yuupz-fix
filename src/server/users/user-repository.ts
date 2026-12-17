import "server-only";

import { ObjectId, type ClientSession, type Db, type Document } from "mongodb";

import type { Role } from "@/domain/identity/roles";
import type { UserListQuery } from "@/features/users/schemas/user-schemas";
import { getMongoDatabase } from "@/server/database/mongo";
import type { Actor } from "@/server/auth/get-actor";

export interface UserDocument extends Document {
  _id: ObjectId;
  name: string;
  email: string;
  username: string;
  role: Role;
  status: "active" | "inactive";
  mustChangePassword: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionDocument extends Document {
  _id: ObjectId;
  userId: ObjectId;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type UserExportDocument = Pick<
  UserDocument,
  "_id" | "name" | "username" | "role" | "status" | "createdAt"
>;

interface IdentityChangeLock extends Document {
  _id: string;
  version: number;
}

export class UserRepository {
  constructor(private readonly database: Db) {}

  static async connect(): Promise<UserRepository> {
    return new UserRepository(await getMongoDatabase());
  }

  async ensureIndexes(): Promise<void> {
    const users = this.database.collection<UserDocument>("user");
    await users.createIndex(
      { username: 1 },
      {
        unique: true,
        name: "user_username_uidx",
        partialFilterExpression: { username: { $gte: "" } },
      },
    );
    await users.createIndex({ email: 1 }, { unique: true, name: "user_email_uidx" });
    await this.database
      .collection<IdentityChangeLock>("identityChangeLocks")
      .updateOne(
        { _id: "identity-change-lock" },
        { $setOnInsert: { version: 0 } },
        { upsert: true },
      );
  }

  async transaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = this.database.client.startSession();
    let result!: T;

    try {
      await session.withTransaction(async () => {
        result = await operation(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  async lockIdentityChanges(session: ClientSession): Promise<void> {
    await this.database
      .collection<IdentityChangeLock>("identityChangeLocks")
      .updateOne({ _id: "identity-change-lock" }, { $inc: { version: 1 } }, { session });
  }

  async findById(id: ObjectId, session?: ClientSession): Promise<UserDocument | null> {
    return this.database
      .collection<UserDocument>("user")
      .findOne({ _id: id }, session ? { session } : undefined);
  }

  async findIdentifierConflict(
    username: string,
    email: string,
    exceptId: ObjectId,
    session: ClientSession,
  ): Promise<boolean> {
    return Boolean(
      await this.database.collection<UserDocument>("user").findOne(
        {
          _id: { $ne: exceptId },
          $or: [{ username }, { email }],
        },
        { session, projection: { _id: 1 } },
      ),
    );
  }

  async findCredentialPassword(userId: ObjectId): Promise<string | null> {
    const account = await this.database
      .collection<Document>("account")
      .findOne({ userId, providerId: "credential" }, { projection: { password: 1 } });
    return typeof account?.password === "string" ? account.password : null;
  }

  async list(
    roles: Role[],
    query: UserListQuery,
  ): Promise<{ users: UserDocument[]; total: number }> {
    const filter: Document = { role: { $in: roles } };
    if (query.search) {
      const safeSearch = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { username: { $regex: safeSearch, $options: "i" } },
        { name: { $regex: safeSearch, $options: "i" } },
      ];
    }

    const users = this.database.collection<UserDocument>("user");
    const total = await users.countDocuments(filter);
    const records = await users
      .find(filter)
      .sort({ name: 1, _id: 1 })
      .skip((query.page - 1) * query.per_page)
      .limit(query.per_page)
      .toArray();

    return { users: records, total };
  }

  async listForExport(roles: Role[], search: string): Promise<UserExportDocument[]> {
    const filter: Document = { role: { $in: roles } };
    if (search) {
      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { username: { $regex: safeSearch, $options: "i" } },
        { name: { $regex: safeSearch, $options: "i" } },
      ];
    }

    return this.database
      .collection<UserDocument>("user")
      .find(filter, {
        projection: { _id: 1, name: 1, username: 1, role: 1, status: 1, createdAt: 1 },
      })
      .sort({ name: 1, _id: 1 })
      .limit(10_001)
      .toArray();
  }

  async insertUser(user: UserDocument, session: ClientSession): Promise<void> {
    await this.database.collection<UserDocument>("user").insertOne(user, { session });
  }

  async insertCredentialAccount(
    userId: ObjectId,
    passwordHash: string,
    now: Date,
    session: ClientSession,
  ): Promise<void> {
    await this.database.collection<Document>("account").insertOne(
      {
        _id: new ObjectId(),
        accountId: userId.toHexString(),
        providerId: "credential",
        userId,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      },
      { session },
    );
  }

  async updateUser(
    id: ObjectId,
    updates: Document,
    now: Date,
    session: ClientSession,
  ): Promise<UserDocument | null> {
    await this.database
      .collection<UserDocument>("user")
      .updateOne({ _id: id }, { $set: { ...updates, updatedAt: now } }, { session });
    return this.findById(id, session);
  }

  async updateCredentialPassword(
    userId: ObjectId,
    passwordHash: string,
    now: Date,
    session: ClientSession,
  ): Promise<boolean> {
    const result = await this.database
      .collection<Document>("account")
      .updateOne(
        { userId, providerId: "credential" },
        { $set: { password: passwordHash, updatedAt: now } },
        { session },
      );
    return result.matchedCount > 0;
  }

  async revokeSessions(userId: ObjectId, session: ClientSession): Promise<void> {
    await this.database
      .collection<SessionDocument>("session")
      .deleteMany({ userId }, { session });
  }

  async recordAudit(
    actor: Actor,
    action: string,
    entityId: ObjectId,
    session: ClientSession,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    await this.database.collection<Document>("auditLogs").insertOne(
      {
        _id: new ObjectId(),
        actorId: new ObjectId(actor.id),
        action,
        entityType: "user",
        entityId,
        metadata,
        createdAt: new Date(),
      },
      { session },
    );
  }
}
