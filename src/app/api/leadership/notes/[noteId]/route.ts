import { leadershipNoteInputSchema } from "@/features/leadership-notes/schemas/leadership-note-schema";
import {
  academicValidationFailure,
  isAcademicResponse,
  requireAcademicActor,
} from "@/server/academics/academic-http";
import { leadershipNoteOperationFailure } from "@/server/leadership-notes/leadership-note-errors";
import { LeadershipNoteService } from "@/server/leadership-notes/leadership-note-service";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";

type RouteContext = { params: Promise<{ noteId: string }> };

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = leadershipNoteInputSchema.safeParse(body);
  if (!input.success) {
    return academicValidationFailure(
      input.error.issues[0]?.message ?? "Data catatan tidak valid.",
    );
  }
  try {
    const { noteId } = await context.params;
    const note = await (
      await LeadershipNoteService.connect()
    ).update(actor, noteId, input.data);
    return successResponse(note, "Catatan berhasil diperbarui.");
  } catch (error) {
    return leadershipNoteOperationFailure(error);
  }
}

export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  try {
    const { noteId } = await context.params;
    await (await LeadershipNoteService.connect()).delete(actor, noteId);
    return successResponse({ id: noteId }, "Catatan berhasil dihapus.");
  } catch (error) {
    return leadershipNoteOperationFailure(error);
  }
}
