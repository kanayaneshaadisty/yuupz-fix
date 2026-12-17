import "server-only";

import { ObjectId, type ClientSession, type Db } from "mongodb";

import {
  leadershipNoteOwnerFilter,
  type LeadershipNotesRole,
} from "@/features/leadership-notes/lib/access";
import type { LeadershipNote, LeadershipNoteInput } from "@/features/leadership-notes/types";
import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";

type LeadershipNoteDocument = {
  _id: ObjectId;
  ownerId: ObjectId;
  ownerRole: LeadershipNotesRole;
  title: string;
  description: string;
  status: LeadershipNoteInput["status"];
  createdAt: Date;
  updatedAt: Date;
};
type LeadershipActor = Actor & { role: LeadershipNotesRole };

function noteRecord(document: LeadershipNoteDocument): LeadershipNote {
  return {
    id: document._id.toHexString(),
    title: document.title,
    description: document.description,
    status: document.status,
    created_at: document.createdAt.toISOString(),
    updated_at: document.updatedAt.toISOString(),
  };
}

function ownerId(actor: LeadershipActor): ObjectId {
  if (!/^[a-f\d]{24}$/i.test(actor.id) || !ObjectId.isValid(actor.id)) {
    throw new Error("invalid actor id");
  }
  return new ObjectId(actor.id);
}

export class LeadershipNoteRepository {
  private readonly database: Db;

  constructor(database: Db) {
    this.database = database;
  }

  static async connect(): Promise<LeadershipNoteRepository> {
    return new LeadershipNoteRepository(await getMongoDatabase());
  }

  async list(actor: LeadershipActor): Promise<LeadershipNote[]> {
    const filter = leadershipNoteOwnerFilter(ownerId(actor), actor.role);
    const documents = await this.database
      .collection<LeadershipNoteDocument>("leadershipNotes")
      .find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .toArray();
    return documents.map(noteRecord);
  }

  async create(actor: LeadershipActor, input: LeadershipNoteInput): Promise<LeadershipNote> {
    const now = new Date();
    const document: LeadershipNoteDocument = {
      _id: new ObjectId(),
      ownerId: ownerId(actor),
      ownerRole: actor.role,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    await this.transaction(async (session) => {
      await this.database
        .collection<LeadershipNoteDocument>("leadershipNotes")
        .insertOne(document, { session });
      await this.recordAudit(actor, "leadership_note.created", document._id, session, {
        ownerRole: document.ownerRole,
        status: document.status,
      });
    });
    return noteRecord(document);
  }

  async update(
    actor: LeadershipActor,
    id: ObjectId,
    input: LeadershipNoteInput,
  ): Promise<LeadershipNote | null> {
    const filter = {
      _id: id,
      ...leadershipNoteOwnerFilter(ownerId(actor), actor.role),
    };
    const now = new Date();
    return this.transaction(async (session) => {
      const updated = await this.database
        .collection<LeadershipNoteDocument>("leadershipNotes")
        .findOneAndUpdate(
          filter,
          { $set: { ...input, updatedAt: now } },
          { returnDocument: "after", session },
        );
      if (!updated) return null;
      await this.recordAudit(actor, "leadership_note.updated", id, session, {
        ownerRole: actor.role,
        status: updated.status,
      });
      return noteRecord(updated);
    });
  }

  async delete(actor: LeadershipActor, id: ObjectId): Promise<boolean> {
    const filter = {
      _id: id,
      ...leadershipNoteOwnerFilter(ownerId(actor), actor.role),
    };
    return this.transaction(async (session) => {
      const result = await this.database
        .collection<LeadershipNoteDocument>("leadershipNotes")
        .deleteOne(filter, { session });
      if (result.deletedCount !== 1) return false;
      await this.recordAudit(actor, "leadership_note.deleted", id, session, {
        ownerRole: actor.role,
      });
      return true;
    });
  }

  private async transaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = this.database.client.startSession();
    try {
      return (await session.withTransaction(operation)) as T;
    } finally {
      await session.endSession();
    }
  }

  private async recordAudit(
    actor: LeadershipActor,
    action: string,
    entityId: ObjectId,
    session: ClientSession,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    await this.database.collection("auditLogs").insertOne(
      {
        _id: new ObjectId(),
        actorId: ownerId(actor),
        action,
        entityType: "leadership_note",
        entityId,
        metadata,
        createdAt: new Date(),
      },
      { session },
    );
  }
}
