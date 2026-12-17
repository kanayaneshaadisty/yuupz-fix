import { practiceSubmitSchema } from "@/features/practice/schemas/practice-schemas";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import {
  practiceOperationFailure,
  practiceValidationFailure,
} from "@/server/practice/practice-http";
import { PracticeService } from "@/server/practice/practice-service";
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
  if (!input.success)
    return practiceValidationFailure(
      input.error.issues[0]?.message ?? "Jawaban kuis tidak valid.",
    );
  try {
    const attempt = await (
      await PracticeService.connect()
    ).submitAttempt(actor, attemptId, input.data);
    return successResponse(attempt, "Jawaban kuis berhasil dikumpulkan.");
  } catch (error) {
    return practiceOperationFailure(error);
  }
}
