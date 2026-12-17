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
    const attempt = await (await PracticeService.connect()).startAttempt(actor, quizId);
    return successResponse(attempt, "Attempt kuis latihan dimulai.", undefined, 201);
  } catch (error) {
    return practiceOperationFailure(error);
  }
}
