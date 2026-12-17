import {
  assignmentListQuerySchema,
  writeAssignmentSchema,
} from "@/features/assignments/schemas/assignment-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  assignmentOperationFailure,
  assignmentValidationFailure,
} from "@/server/assignments/assignment-http";
import { AssignmentService } from "@/server/assignments/assignment-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const params = new URL(request.url).searchParams;
  const query = assignmentListQuerySchema.safeParse({
    course_id: params.get("course_id") ?? undefined,
    search: params.get("search") ?? "",
    status: params.get("status") ?? undefined,
    page: params.get("page") ?? undefined,
    per_page: params.get("per_page") ?? undefined,
  });
  if (!query.success) {
    return assignmentValidationFailure(
      query.error.issues[0]?.message ?? "Filter tugas tidak valid.",
    );
  }
  try {
    const result = await (await AssignmentService.connect()).list(actor, query.data);
    return successResponse(result.assignments, "Tugas berhasil dimuat.", {
      page: query.data.page,
      per_page: query.data.per_page,
      total: result.total,
      total_pages: Math.ceil(result.total / query.data.per_page),
    });
  } catch (error) {
    return assignmentOperationFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = writeAssignmentSchema.safeParse(body);
  if (!input.success) {
    return assignmentValidationFailure(
      input.error.issues[0]?.message ?? "Data tugas tidak valid.",
    );
  }
  try {
    const assignment = await (await AssignmentService.connect()).create(actor, input.data);
    return successResponse(assignment, "Tugas berhasil dibuat.", undefined, 201);
  } catch (error) {
    return assignmentOperationFailure(error);
  }
}
