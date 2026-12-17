import {
  materialListQuerySchema,
  writeMaterialSchema,
} from "@/features/materials/schemas/material-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  materialOperationFailure,
  materialValidationFailure,
} from "@/server/materials/material-http";
import { MaterialService } from "@/server/materials/material-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const params = new URL(request.url).searchParams;
  const query = materialListQuerySchema.safeParse({
    course_id: params.get("course_id") ?? undefined,
    search: params.get("search") ?? "",
    status: params.get("status") ?? undefined,
    page: params.get("page") ?? undefined,
    per_page: params.get("per_page") ?? undefined,
  });
  if (!query.success) {
    return materialValidationFailure(
      query.error.issues[0]?.message ?? "Filter materi tidak valid.",
    );
  }

  try {
    const result = await (await MaterialService.connect()).list(actor, query.data);
    return successResponse(result.data, "Materi berhasil dimuat.", {
      page: query.data.page,
      per_page: query.data.per_page,
      total: result.total,
      total_pages: Math.ceil(result.total / query.data.per_page),
    });
  } catch (error) {
    return materialOperationFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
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

  try {
    const material = await (await MaterialService.connect()).create(actor, input.data);
    return successResponse(material, "Materi berhasil dibuat.", undefined, 201);
  } catch (error) {
    return materialOperationFailure(error);
  }
}
