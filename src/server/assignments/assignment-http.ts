import { failureResponse } from "@/server/http/api-response";
import { AssignmentServiceError } from "@/server/assignments/assignment-errors";

export function assignmentValidationFailure(message: string): Response {
  return failureResponse({ code: "VALIDATION_FAILED", message }, 400);
}

export function assignmentOperationFailure(error: unknown): Response {
  if (error instanceof AssignmentServiceError) {
    return failureResponse({ code: error.code, message: error.message }, error.status);
  }
  return failureResponse(
    { code: "ASSIGNMENT_OPERATION_FAILED", message: "Permintaan tugas belum dapat diproses." },
    500,
  );
}
