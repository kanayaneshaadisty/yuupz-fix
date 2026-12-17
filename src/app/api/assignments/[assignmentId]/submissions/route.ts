import { submissionListQuerySchema } from "@/features/assignments/schemas/assignment-schemas";
import { successResponse } from "@/server/http/api-response";
import {
  assignmentOperationFailure,
  assignmentValidationFailure,
} from "@/server/assignments/assignment-http";
import { AssignmentService } from "@/server/assignments/assignment-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type RouteContext = { params: Promise<{ assignmentId: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const params = new URL(request.url).searchParams;
  const query = submissionListQuerySchema.safeParse({
    search: params.get("search") ?? "",
    submission_id: params.get("submission_id") ?? undefined,
    page: params.get("page") ?? undefined,
    per_page: params.get("per_page") ?? undefined,
  });
  if (!query.success) {
    return assignmentValidationFailure(
      query.error.issues[0]?.message ?? "Filter pengumpulan tidak valid.",
    );
  }
  try {
    const { assignmentId } = await context.params;
    const result = await (
      await AssignmentService.connect()
    ).listSubmissions(actor, assignmentId, query.data);
    return successResponse(result.submissions, "Pengumpulan tugas berhasil dimuat.", {
      page: query.data.page,
      per_page: query.data.per_page,
      total: result.total,
      total_pages: Math.ceil(result.total / query.data.per_page),
    });
  } catch (error) {
    return assignmentOperationFailure(error);
  }
}
