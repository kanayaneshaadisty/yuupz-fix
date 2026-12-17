import "server-only";

import { ObjectId } from "mongodb";

import { getMongoDatabase } from "@/server/database/mongo";

export async function recordAuthEvent(
  actorId: string,
  action: "auth.login" | "auth.logout" | "auth.password_changed",
  entityType: "auth_session" | "user",
): Promise<void> {
  if (!ObjectId.isValid(actorId)) return;

  try {
    const database = await getMongoDatabase();
    await database.collection("auditLogs").insertOne({
      _id: new ObjectId(),
      actorId: new ObjectId(actorId),
      action,
      entityType,
      entityId: entityType === "user" ? new ObjectId(actorId) : null,
      createdAt: new Date(),
    });
  } catch {
    // Authentication must not fail because an audit record could not be saved.
  }
}
