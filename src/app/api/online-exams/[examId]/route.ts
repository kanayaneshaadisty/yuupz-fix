import { examWriteSchema } from "@/features/exams/schemas/exam-schemas";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { examOperationFailure, examValidationFailure } from "@/server/exams/exam-http";
import { OnlineExamService } from "@/server/exams/exam-service";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ examId: string }> },
): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { examId } = await params;
  try {
    const exam = await (await OnlineExamService.connect()).get(actor, examId);
    return successResponse(exam, "Ujian online berhasil dimuat.");
  } catch (error) {
    return examOperationFailure(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ examId: string }> },
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { examId } = await params;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = examWriteSchema.safeParse(body);
  if (!input.success) {
    return examValidationFailure(input.error.issues[0]?.message ?? "Data ujian tidak valid.");
  }
  try {
    const exam = await (await OnlineExamService.connect()).update(actor, examId, input.data);
    return successResponse(exam, "Draft ujian online berhasil diperbarui.");
  } catch (error) {
    return examOperationFailure(error);
  }
}
