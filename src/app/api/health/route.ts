import { failureResponse, successResponse } from "@/server/http/api-response";
import { getReadinessStatus } from "@/server/health/health.service";
import { connection } from "next/server";

export async function GET(): Promise<Response> {
  await connection();

  try {
    const readiness = await getReadinessStatus();

    return successResponse(readiness, "Service is ready.");
  } catch {
    return failureResponse(
      {
        code: "SERVICE_UNAVAILABLE",
        message: "The service is temporarily unavailable.",
      },
      503,
    );
  }
}
