import { failureResponse } from "@/server/http/api-response";
import { OnlineExamServiceError } from "@/server/exams/exam-errors";

export function examValidationFailure(message: string): Response {
  return failureResponse({ code: "VALIDATION_FAILED", message }, 400);
}

export function examOperationFailure(error: unknown): Response {
  if (error instanceof OnlineExamServiceError) {
    return failureResponse({ code: error.code, message: error.message }, error.status);
  }
  return failureResponse(
    { code: "ONLINE_EXAM_FAILED", message: "Ujian online belum dapat diproses." },
    500,
  );
}
