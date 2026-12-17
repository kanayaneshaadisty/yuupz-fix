import { practiceSubmitSchema } from "@/features/practice/schemas/practice-schemas";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { examOperationFailure, examValidationFailure } from "@/server/exams/exam-http";
import { OnlineExamService } from "@/server/exams/exam-service";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { attemptId } = await params;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = practiceSubmitSchema.safeParse(body);
  if (!input.success) {
    return examValidationFailure(
      input.error.issues[0]?.message ?? "Jawaban ujian tidak valid.",
    );
  }
  try {
    const attempt = await (
      await OnlineExamService.connect()
    ).submitAttempt(actor, attemptId, input.data.answers);
    return successResponse(attempt, "Jawaban ujian berhasil dikumpulkan.");
  } catch (error) {
    return examOperationFailure(error);
  }
}
