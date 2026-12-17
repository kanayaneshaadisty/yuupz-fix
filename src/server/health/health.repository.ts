import "server-only";

import { getMongoDatabase } from "@/server/database/mongo";

export async function checkDatabaseConnection(): Promise<void> {
  const database = await getMongoDatabase();
  await database.command({ ping: 1 });
}
