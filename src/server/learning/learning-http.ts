import { failureResponse } from "@/server/http/api-response";
import { LearningServiceError } from "@/server/learning/learning-errors";

export function learningValidationFailure(message: string): Response {
  return failureResponse({ code: "VALIDATION_FAILED", message }, 400);
}

export function learningOperationFailure(error: unknown): Response {
  if (error instanceof LearningServiceError) {
    return failureResponse({ code: error.code, message: error.message }, error.status);
  }
  return failureResponse(
    {
      code: "LEARNING_OPERATION_FAILED",
      message: "Permintaan pembelajaran belum dapat diproses.",
    },
    500,
  );
}
