import { failureResponse } from "@/server/http/api-response";
import { MaterialServiceError } from "@/server/materials/material-errors";

export function materialValidationFailure(message: string): Response {
  return failureResponse({ code: "VALIDATION_FAILED", message }, 400);
}

export function materialOperationFailure(error: unknown): Response {
  if (error instanceof MaterialServiceError) {
    return failureResponse({ code: error.code, message: error.message }, error.status);
  }
  return failureResponse(
    { code: "MATERIAL_OPERATION_FAILED", message: "Permintaan materi belum dapat diproses." },
    500,
  );
}
