import type { Actor } from "@/server/auth/get-actor";
import { getActorFromHeaders } from "@/server/auth/get-actor";
import { failureResponse } from "@/server/http/api-response";
import { AcademicServiceError } from "@/server/academics/academic-errors";

export async function requireAcademicActor(request: Request): Promise<Actor | Response> {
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
        { code: "PASSWORD_CHANGE_REQUIRED", message: "Ubah kata sandi sebelum membuka LMS." },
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

export function isAcademicResponse(value: Actor | Response): value is Response {
  return value instanceof Response;
}

export function academicValidationFailure(message: string): Response {
  return failureResponse({ code: "VALIDATION_FAILED", message }, 400);
}

export function academicOperationFailure(error: unknown): Response {
  if (error instanceof AcademicServiceError) {
    return failureResponse({ code: error.code, message: error.message }, error.status);
  }
  return failureResponse(
    {
      code: "ACADEMIC_OPERATION_FAILED",
      message: "Permintaan data akademik belum dapat diproses.",
    },
    500,
  );
}
