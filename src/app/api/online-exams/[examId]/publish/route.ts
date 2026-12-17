import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { examOperationFailure } from "@/server/exams/exam-http";
import { OnlineExamService } from "@/server/exams/exam-service";
import { successResponse } from "@/server/http/api-response";
import { requireSameOrigin } from "@/server/http/request";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ examId: string }> },
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { examId } = await params;
  try {
    await (await OnlineExamService.connect()).publish(actor, examId);
    return successResponse(null, "Ujian online berhasil dibuka untuk course.");
  } catch (error) {
    return examOperationFailure(error);
  }
}
