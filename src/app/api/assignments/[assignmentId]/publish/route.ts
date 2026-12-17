import { successResponse } from "@/server/http/api-response";
import { requireSameOrigin } from "@/server/http/request";
import { assignmentOperationFailure } from "@/server/assignments/assignment-http";
import { AssignmentService } from "@/server/assignments/assignment-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type RouteContext = { params: Promise<{ assignmentId: string }> };

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  try {
    const { assignmentId } = await context.params;
    await (await AssignmentService.connect()).publish(actor, assignmentId);
    return successResponse(null, "Tugas berhasil dipublikasikan.");
  } catch (error) {
    return assignmentOperationFailure(error);
  }
}
