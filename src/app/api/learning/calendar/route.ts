import { learningCalendarQuerySchema } from "@/features/learning/schemas/learning-schemas";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { successResponse } from "@/server/http/api-response";
import {
  learningOperationFailure,
  learningValidationFailure,
} from "@/server/learning/learning-http";
import { LearningService } from "@/server/learning/learning-service";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const url = new URL(request.url);
  const query = learningCalendarQuerySchema.safeParse({
    from: url.searchParams.get("from"),
    to: url.searchParams.get("to"),
  });
  if (!query.success)
    return learningValidationFailure(
      query.error.issues[0]?.message ?? "Rentang kalender tidak valid.",
    );
  try {
    const events = await (await LearningService.connect()).calendar(actor, query.data);
    return successResponse(events, "Kalender belajar berhasil dimuat.");
  } catch (error) {
    return learningOperationFailure(error);
  }
}
