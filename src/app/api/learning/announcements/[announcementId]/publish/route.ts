import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { requireSameOrigin } from "@/server/http/request";
import { successResponse } from "@/server/http/api-response";
import { learningOperationFailure } from "@/server/learning/learning-http";
import { LearningService } from "@/server/learning/learning-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ announcementId: string }> },
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { announcementId } = await params;
  try {
    await (await LearningService.connect()).publishAnnouncement(actor, announcementId);
    return successResponse(null, "Pengumuman berhasil dipublikasikan.");
  } catch (error) {
    return learningOperationFailure(error);
  }
}
