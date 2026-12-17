import { createClassGroupSchema } from "@/features/academics/schemas/academic-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  academicOperationFailure,
  academicValidationFailure,
  isAcademicResponse,
  requireAcademicActor,
} from "@/server/academics/academic-http";
import { AcademicService } from "@/server/academics/academic-service";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const academicYearId = new URL(request.url).searchParams.get("academic_year_id") ?? undefined;

  try {
    const groups = await (
      await AcademicService.connect()
    ).listClassGroups(actor, academicYearId);
    return successResponse(groups, "Kelas berhasil dimuat.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = createClassGroupSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Data kelas tidak valid.",
    );
  }

  try {
    const group = await (await AcademicService.connect()).createClassGroup(actor, input.data);
    return successResponse(group, "Kelas berhasil dibuat.", undefined, 201);
  } catch (error) {
    return academicOperationFailure(error);
  }
}
