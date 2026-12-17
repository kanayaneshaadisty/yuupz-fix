import { updateClassGroupSchema } from "@/features/academics/schemas/academic-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  academicOperationFailure,
  academicValidationFailure,
  isAcademicResponse,
  requireAcademicActor,
} from "@/server/academics/academic-http";
import { AcademicService } from "@/server/academics/academic-service";

type ClassGroupRouteContext = { params: Promise<{ classGroupId: string }> };

export async function PATCH(
  request: Request,
  context: ClassGroupRouteContext,
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { classGroupId } = await context.params;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = updateClassGroupSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Data kelas tidak valid.",
    );
  }

  try {
    const group = await (
      await AcademicService.connect()
    ).updateClassGroup(actor, classGroupId, input.data);
    return successResponse(group, "Kelas berhasil diperbarui.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}

export async function DELETE(
  request: Request,
  context: ClassGroupRouteContext,
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { classGroupId } = await context.params;

  try {
    await (await AcademicService.connect()).deleteClassGroup(actor, classGroupId);
    return successResponse(null, "Kelas berhasil dihapus.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}
