import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { examOperationFailure } from "@/server/exams/exam-http";
import { OnlineExamService } from "@/server/exams/exam-service";
import { successResponse } from "@/server/http/api-response";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { attemptId } = await params;
  try {
    const attempt = await (
      await OnlineExamService.connect()
    ).getStudentAttempt(actor, attemptId);
    return successResponse(attempt, "Status ujian berhasil dimuat.");
  } catch (error) {
    return examOperationFailure(error);
  }
}
