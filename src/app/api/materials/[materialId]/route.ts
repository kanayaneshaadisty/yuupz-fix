import { writeMaterialSchema } from "@/features/materials/schemas/material-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  materialOperationFailure,
  materialValidationFailure,
} from "@/server/materials/material-http";
import { MaterialService } from "@/server/materials/material-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type MaterialRouteContext = { params: Promise<{ materialId: string }> };

export async function PUT(request: Request, context: MaterialRouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = writeMaterialSchema.safeParse(body);
  if (!input.success) {
    return materialValidationFailure(
      input.error.issues[0]?.message ?? "Data materi tidak valid.",
    );
  }
  const { materialId } = await context.params;

  try {
    const material = await (
      await MaterialService.connect()
    ).update(actor, materialId, input.data);
    return successResponse(material, "Materi berhasil diperbarui.");
  } catch (error) {
    return materialOperationFailure(error);
  }
}
