import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { practiceOperationFailure } from "@/server/practice/practice-http";
import { PracticeService } from "@/server/practice/practice-service";
import { successResponse } from "@/server/http/api-response";
import { requireSameOrigin } from "@/server/http/request";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ quizId: string }> },
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { quizId } = await params;
  try {
    await (await PracticeService.connect()).publish(actor, quizId);
    return successResponse(null, "Kuis latihan berhasil dipublikasikan.");
  } catch (error) {
    return practiceOperationFailure(error);
  }
}
