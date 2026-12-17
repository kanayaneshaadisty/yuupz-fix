import { writeAssignmentSchema } from "@/features/assignments/schemas/assignment-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  assignmentOperationFailure,
  assignmentValidationFailure,
} from "@/server/assignments/assignment-http";
import { AssignmentService } from "@/server/assignments/assignment-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type RouteContext = { params: Promise<{ assignmentId: string }> };

export async function PUT(request: Request, context: RouteContext): Promise<Response> {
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
    const { assignmentId } = await context.params;
    const assignment = await (
      await AssignmentService.connect()
    ).update(actor, assignmentId, input.data);
    return successResponse(assignment, "Tugas berhasil diperbarui.");
  } catch (error) {
    return assignmentOperationFailure(error);
  }
}
