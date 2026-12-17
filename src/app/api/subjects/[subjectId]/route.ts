import { updateSubjectSchema } from "@/features/academics/schemas/academic-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  academicOperationFailure,
  academicValidationFailure,
  isAcademicResponse,
  requireAcademicActor,
} from "@/server/academics/academic-http";
import { AcademicService } from "@/server/academics/academic-service";

type SubjectRouteContext = { params: Promise<{ subjectId: string }> };

export async function PATCH(request: Request, context: SubjectRouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { subjectId } = await context.params;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = updateSubjectSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Data mata pelajaran tidak valid.",
    );
  }

  try {
    const subject = await (
      await AcademicService.connect()
    ).updateSubject(actor, subjectId, input.data);
    return successResponse(subject, "Mata pelajaran berhasil diperbarui.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}

export async function DELETE(
  request: Request,
  context: SubjectRouteContext,
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { subjectId } = await context.params;

  try {
    await (await AcademicService.connect()).deleteSubject(actor, subjectId);
    return successResponse(null, "Mata pelajaran berhasil dihapus.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}
