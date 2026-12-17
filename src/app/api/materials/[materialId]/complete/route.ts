import { successResponse } from "@/server/http/api-response";
import { requireSameOrigin } from "@/server/http/request";
import { materialOperationFailure } from "@/server/materials/material-http";
import { MaterialService } from "@/server/materials/material-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type MaterialRouteContext = { params: Promise<{ materialId: string }> };

export async function POST(request: Request, context: MaterialRouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { materialId } = await context.params;

  try {
    await (await MaterialService.connect()).complete(actor, materialId);
    return successResponse(null, "Progress materi berhasil disimpan.");
  } catch (error) {
    return materialOperationFailure(error);
  }
}
