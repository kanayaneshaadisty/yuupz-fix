import { assignMembersSchema } from "@/features/academics/schemas/academic-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  academicOperationFailure,
  academicValidationFailure,
  isAcademicResponse,
  requireAcademicActor,
} from "@/server/academics/academic-http";
import { AcademicService } from "@/server/academics/academic-service";

type CourseRouteContext = { params: Promise<{ courseId: string }> };

export async function PUT(request: Request, context: CourseRouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { courseId } = await context.params;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = assignMembersSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Daftar siswa tidak valid.",
    );
  }

  try {
    await (
      await AcademicService.connect()
    ).assignStudents(actor, courseId, input.data.user_ids);
    return successResponse(null, "Peserta course berhasil diperbarui.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}
