import { failureResponse } from "@/server/http/api-response";
import { PracticeServiceError } from "@/server/practice/practice-errors";

export function practiceValidationFailure(message: string): Response {
  return failureResponse({ code: "VALIDATION_FAILED", message }, 400);
}

export function practiceOperationFailure(error: unknown): Response {
  if (error instanceof PracticeServiceError) {
    return failureResponse({ code: error.code, message: error.message }, error.status);
  }
  return failureResponse(
    { code: "PRACTICE_QUIZ_FAILED", message: "Data kuis latihan belum dapat diproses." },
    500,
  );
}
