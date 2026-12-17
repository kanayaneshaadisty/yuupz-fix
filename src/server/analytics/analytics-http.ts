import { failureResponse } from "@/server/http/api-response";
import { AnalyticsServiceError } from "@/server/analytics/analytics-errors";

export function analyticsOperationFailure(error: unknown): Response {
  if (error instanceof AnalyticsServiceError)
    return failureResponse({ code: error.code, message: error.message }, error.status);
  return failureResponse(
    { code: "ANALYTICS_READ_FAILED", message: "Ringkasan belum dapat dimuat." },
    500,
  );
}
