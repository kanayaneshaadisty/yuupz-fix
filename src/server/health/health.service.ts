import "server-only";

import { checkDatabaseConnection } from "@/server/health/health.repository";

export async function getReadinessStatus() {
  await checkDatabaseConnection();

  return {
    status: "ready" as const,
    dependencies: {
      database: "connected" as const,
    },
  };
}
