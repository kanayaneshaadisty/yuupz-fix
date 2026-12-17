import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { practiceOperationFailure } from "@/server/practice/practice-http";
import { PracticeService } from "@/server/practice/practice-service";
import { successResponse } from "@/server/http/api-response";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { attemptId } = await params;
  try {
    const attempt = await (await PracticeService.connect()).getAttempt(actor, attemptId);
    return successResponse(attempt, "Attempt kuis berhasil dimuat.");
  } catch (error) {
    return practiceOperationFailure(error);
  }
}
