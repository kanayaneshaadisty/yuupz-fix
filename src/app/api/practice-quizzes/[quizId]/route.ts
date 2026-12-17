import { practiceWriteSchema } from "@/features/practice/schemas/practice-schemas";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import {
  practiceOperationFailure,
  practiceValidationFailure,
} from "@/server/practice/practice-http";
import { PracticeService } from "@/server/practice/practice-service";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ quizId: string }> },
): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { quizId } = await params;
  try {
    const quiz = await (await PracticeService.connect()).get(actor, quizId);
    return successResponse(quiz, "Kuis latihan berhasil dimuat.");
  } catch (error) {
    return practiceOperationFailure(error);
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ quizId: string }> },
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { quizId } = await params;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = practiceWriteSchema.safeParse(body);
  if (!input.success)
    return practiceValidationFailure(
      input.error.issues[0]?.message ?? "Data kuis tidak valid.",
    );
  try {
    const quiz = await (await PracticeService.connect()).update(actor, quizId, input.data);
    return successResponse(quiz, "Draft kuis latihan berhasil diperbarui.");
  } catch (error) {
    return practiceOperationFailure(error);
  }
}
