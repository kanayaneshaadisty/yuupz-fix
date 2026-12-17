import { returnSubmissionSchema } from "@/features/assignments/schemas/assignment-schemas";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import {
  assignmentOperationFailure,
  assignmentValidationFailure,
} from "@/server/assignments/assignment-http";
import { AssignmentService } from "@/server/assignments/assignment-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type RouteContext = { params: Promise<{ submissionId: string }> };

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = returnSubmissionSchema.safeParse(body);
  if (!input.success) {
    return assignmentValidationFailure(
      input.error.issues[0]?.message ?? "Arahan revisi tidak valid.",
    );
  }
  try {
    const { submissionId } = await context.params;
    await (
      await AssignmentService.connect()
    ).returnForRevision(actor, submissionId, input.data);
    return successResponse(null, "Tugas dikembalikan kepada siswa untuk direvisi.");
  } catch (error) {
    return assignmentOperationFailure(error);
  }
}
