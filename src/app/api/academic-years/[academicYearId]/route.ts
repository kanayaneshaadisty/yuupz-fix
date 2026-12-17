import { updateAcademicYearSchema } from "@/features/academics/schemas/academic-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  academicOperationFailure,
  academicValidationFailure,
  isAcademicResponse,
  requireAcademicActor,
} from "@/server/academics/academic-http";
import { AcademicService } from "@/server/academics/academic-service";

type AcademicYearRouteContext = { params: Promise<{ academicYearId: string }> };

export async function PATCH(
  request: Request,
  context: AcademicYearRouteContext,
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { academicYearId } = await context.params;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = updateAcademicYearSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Data tahun ajaran tidak valid.",
    );
  }

  try {
    const year = await (
      await AcademicService.connect()
    ).updateAcademicYear(actor, academicYearId, input.data);
    return successResponse(year, "Tahun ajaran berhasil diperbarui.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}

export async function DELETE(
  request: Request,
  context: AcademicYearRouteContext,
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { academicYearId } = await context.params;

  try {
    await (await AcademicService.connect()).deleteAcademicYear(actor, academicYearId);
    return successResponse(null, "Tahun ajaran berhasil dihapus.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}
