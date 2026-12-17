import "server-only";

import type { Db } from "mongodb";

import { seedDemoAcademics } from "@/server/seed/seed-academics";
import { seedDemoLearning } from "@/server/seed/seed-learning";
import { seedDemoInteractiveLearning } from "@/server/seed/seed-interactive-learning";
import { seedDemoExams } from "@/server/seed/seed-exams";
import { ensureDemoUserIndexes, seedDemoUsers } from "@/server/seed/seed-users";
import { isDemoSeedingEnabled } from "@/server/seed/seed-config";
import { getMongoDatabase } from "@/server/database/mongo";

export async function seedDemoData(database?: Db): Promise<void> {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Demo records can only be seeded when NODE_ENV=development.");
  }

  const connection = database ?? (await getMongoDatabase());
  await ensureDemoUserIndexes(connection);
  const now = new Date();
  const session = connection.client.startSession();

  try {
    await session.withTransaction(async () => {
      const dataset = await seedDemoUsers(connection, now, session);
      await seedDemoAcademics(connection, dataset, now, session);
      await seedDemoLearning(connection, dataset.courses, now, session);
      await seedDemoInteractiveLearning(connection, dataset.courses, now, session);
      await seedDemoExams(connection, dataset.courses, now, session);
    });
  } finally {
    await session.endSession();
  }
}

export async function seedDemoDataOnStartup(): Promise<void> {
  if (!isDemoSeedingEnabled(process.env)) return;

  // An unset Mongo URI is the expected state for this project right now.
  if (!process.env.MONGODB_URI?.trim()) {
    console.info("Yuupz LMS demo seed skipped: MONGODB_URI is not configured.");
    return;
  }

  await seedDemoData();
  console.info("Yuupz LMS development demo data is ready.");
}
