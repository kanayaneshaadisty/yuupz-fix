import { updateCourseSchema } from "@/features/academics/schemas/academic-schemas";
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

export async function PATCH(request: Request, context: CourseRouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { courseId } = await context.params;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = updateCourseSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Data course tidak valid.",
    );
  }

  try {
    const course = await (
      await AcademicService.connect()
    ).updateCourse(actor, courseId, input.data);
    return successResponse(course, "Course berhasil diperbarui.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}

export async function DELETE(request: Request, context: CourseRouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { courseId } = await context.params;

  try {
    await (await AcademicService.connect()).deleteCourse(actor, courseId);
    return successResponse(null, "Course berhasil dihapus.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}
