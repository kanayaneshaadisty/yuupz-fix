import { createSubjectSchema } from "@/features/academics/schemas/academic-schemas";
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
    const subjects = await (await AcademicService.connect()).listSubjects(actor);
    return successResponse(subjects, "Mata pelajaran berhasil dimuat.");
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
  const input = createSubjectSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Data mata pelajaran tidak valid.",
    );
  }

  try {
    const subject = await (await AcademicService.connect()).createSubject(actor, input.data);
    return successResponse(subject, "Mata pelajaran berhasil dibuat.", undefined, 201);
  } catch (error) {
    return academicOperationFailure(error);
  }
}
