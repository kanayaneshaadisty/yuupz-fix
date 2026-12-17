import { createAcademicYearSchema } from "@/features/academics/schemas/academic-schemas";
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

  try {
    const years = await (await AcademicService.connect()).listAcademicYears(actor);
    return successResponse(years, "Tahun ajaran berhasil dimuat.");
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
  const input = createAcademicYearSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Data tahun ajaran tidak valid.",
    );
  }

  try {
    const year = await (await AcademicService.connect()).createAcademicYear(actor, input.data);
    return successResponse(year, "Tahun ajaran berhasil dibuat.", undefined, 201);
  } catch (error) {
    return academicOperationFailure(error);
  }
}
