import { announcementWriteSchema } from "@/features/learning/schemas/learning-schemas";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import { successResponse } from "@/server/http/api-response";
import {
  learningOperationFailure,
  learningValidationFailure,
} from "@/server/learning/learning-http";
import { LearningService } from "@/server/learning/learning-service";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ announcementId: string }> },
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { announcementId } = await params;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = announcementWriteSchema.safeParse(body);
  if (!input.success)
    return learningValidationFailure(
      input.error.issues[0]?.message ?? "Data pengumuman tidak valid.",
    );
  try {
    const announcement = await (
      await LearningService.connect()
    ).updateAnnouncement(actor, announcementId, input.data);
    return successResponse(announcement, "Draft pengumuman berhasil diperbarui.");
  } catch (error) {
    return learningOperationFailure(error);
  }
}
