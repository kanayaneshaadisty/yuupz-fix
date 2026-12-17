import { ObjectId } from "mongodb";

import { changePasswordSchema } from "@/features/auth/schemas/change-password-schema";
import { getActorFromHeaders } from "@/server/auth/get-actor";
import { getAuth } from "@/server/auth/auth";
import { recordAuthEvent } from "@/server/audit/record-auth-event";
import { getMongoDatabase } from "@/server/database/mongo";
import { failureResponse, successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";

export async function POST(request: Request): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;

  const actor = await getActorFromHeaders(request.headers);

  if (!actor) {
    return failureResponse(
      { code: "UNAUTHENTICATED", message: "Silakan masuk kembali untuk melanjutkan." },
      401,
    );
  }

  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = changePasswordSchema.safeParse(body);

  if (!input.success) {
    return failureResponse(
      {
        code: "VALIDATION_FAILED",
        message: input.error.issues[0]?.message ?? "Periksa kembali data.",
      },
      400,
    );
  }

  try {
    await getAuth().api.changePassword({
      body: {
        currentPassword: input.data.currentPassword,
        newPassword: input.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: request.headers,
    });
  } catch (error) {
    const statusCode =
      typeof error === "object" && error !== null && "statusCode" in error
        ? Number(error.statusCode)
        : 0;

    if (statusCode === 401 || statusCode === 400) {
      return failureResponse(
        { code: "CURRENT_PASSWORD_INVALID", message: "Kata sandi saat ini tidak cocok." },
        400,
      );
    }

    return failureResponse(
      { code: "PASSWORD_CHANGE_FAILED", message: "Kata sandi belum bisa diperbarui." },
      500,
    );
  }

  await recordAuthEvent(actor.id, "auth.password_changed", "user");

  try {
    const database = await getMongoDatabase();

    await database
      .collection("user")
      .updateOne(
        { _id: new ObjectId(actor.id) },
        { $set: { mustChangePassword: false, updatedAt: new Date() } },
      );
  } catch {
    return failureResponse(
      {
        code: "PASSWORD_STATUS_SYNC_FAILED",
        message: "Kata sandi sudah diperbarui. Keluar lalu masuk kembali sebelum melanjutkan.",
      },
      503,
    );
  }

  return successResponse({ mustChangePassword: false }, "Kata sandi berhasil diperbarui.");
}
