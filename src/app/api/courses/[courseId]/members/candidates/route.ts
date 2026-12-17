import { eligibleMemberQuerySchema } from "@/features/academics/schemas/academic-schemas";
import { successResponse } from "@/server/http/api-response";
import {
  academicOperationFailure,
  academicValidationFailure,
  isAcademicResponse,
  requireAcademicActor,
} from "@/server/academics/academic-http";
import { AcademicService } from "@/server/academics/academic-service";

type CourseRouteContext = { params: Promise<{ courseId: string }> };

export async function GET(request: Request, context: CourseRouteContext): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { courseId } = await context.params;
  const params = new URL(request.url).searchParams;
  const query = eligibleMemberQuerySchema.safeParse({
    type: params.get("type"),
    page: params.get("page") ?? undefined,
    per_page: params.get("per_page") ?? undefined,
    search: params.get("search") ?? "",
  });
  if (!query.success) {
    return academicValidationFailure(
      query.error.issues[0]?.message ?? "Filter anggota tidak valid.",
    );
  }

  try {
    const result = await (
      await AcademicService.connect()
    ).eligibleMembers(actor, courseId, query.data);
    return successResponse(result.users, "Calon anggota course berhasil dimuat.", {
      page: query.data.page,
      per_page: query.data.per_page,
      total: result.total,
      total_pages: Math.ceil(result.total / query.data.per_page),
    });
  } catch (error) {
    return academicOperationFailure(error);
  }
}
