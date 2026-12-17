import type { Actor } from "@/server/auth/get-actor";
import { getActorFromHeaders } from "@/server/auth/get-actor";
import { failureResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import { UserServiceError } from "@/server/users/user-errors";
import { UserWorkbookParseError } from "@/features/users/lib/parse-user-workbook";

export { isResponse, readJson, requireSameOrigin };

export async function requireUserManagementActor(request: Request): Promise<Actor | Response> {
  try {
    const actor = await getActorFromHeaders(request.headers);
    if (!actor) {
      return failureResponse(
        { code: "UNAUTHENTICATED", message: "Silakan masuk kembali untuk melanjutkan." },
        401,
      );
    }
    if (actor.mustChangePassword) {
      return failureResponse(
        { code: "PASSWORD_CHANGE_REQUIRED", message: "Ubah password sebelum mengelola akun." },
        403,
      );
    }
    return actor;
  } catch {
    return failureResponse(
      { code: "AUTH_UNAVAILABLE", message: "Sesi belum dapat diverifikasi." },
      503,
    );
  }
}

export function validationFailure(message: string): Response {
  return failureResponse({ code: "VALIDATION_FAILED", message }, 400);
}

export function userOperationFailure(error: unknown): Response {
  if (error instanceof UserServiceError) {
    return failureResponse({ code: error.code, message: error.message }, error.status);
  }
  return failureResponse(
    { code: "USER_OPERATION_FAILED", message: "Permintaan akun belum dapat diproses." },
    500,
  );
}

export function userWorkbookFailure(error: unknown): Response {
  if (error instanceof UserWorkbookParseError) {
    return failureResponse({ code: "USER_WORKBOOK_INVALID", message: error.message }, 422);
  }
  return userOperationFailure(error);
}
