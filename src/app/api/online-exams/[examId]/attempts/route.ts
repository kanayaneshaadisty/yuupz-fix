import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { examOperationFailure } from "@/server/exams/exam-http";
import { OnlineExamService } from "@/server/exams/exam-service";
import { successResponse } from "@/server/http/api-response";
import { requireSameOrigin } from "@/server/http/request";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ examId: string }> },
): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { examId } = await params;
  try {
    const rows = await (await OnlineExamService.connect()).listAttempts(actor, examId);
    return successResponse(rows, "Daftar peserta ujian berhasil dimuat.");
  } catch (error) {
    return examOperationFailure(error);
  }
}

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
    const attempt = await (await OnlineExamService.connect()).startAttempt(actor, examId);
    return successResponse(attempt, "Percobaan ujian siap dilanjutkan.");
  } catch (error) {
    return examOperationFailure(error);
  }
}
