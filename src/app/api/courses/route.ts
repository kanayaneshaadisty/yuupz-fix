import {
  createCourseSchema,
  courseListQuerySchema,
} from "@/features/academics/schemas/academic-schemas";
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
  const params = new URL(request.url).searchParams;
  const query = courseListQuerySchema.safeParse({
    page: params.get("page") ?? undefined,
    per_page: params.get("per_page") ?? undefined,
    search: params.get("search") ?? "",
  });
  if (!query.success) {
    return academicValidationFailure(
      query.error.issues[0]?.message ?? "Filter course tidak valid.",
    );
  }

  try {
    const result = await (await AcademicService.connect()).listCourses(actor, query.data);
    return successResponse(result.courses, "Course berhasil dimuat.", {
      page: query.data.page,
      per_page: query.data.per_page,
      total: result.total,
      total_pages: Math.ceil(result.total / query.data.per_page),
    });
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
  const input = createCourseSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Data course tidak valid.",
    );
  }

  try {
    const course = await (await AcademicService.connect()).createCourse(actor, input.data);
    return successResponse(course, "Course berhasil dibuat.", undefined, 201);
  } catch (error) {
    return academicOperationFailure(error);
  }
}
