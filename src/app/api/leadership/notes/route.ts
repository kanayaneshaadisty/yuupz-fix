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

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  try {
    const notes = await (await LeadershipNoteService.connect()).list(actor);
    return successResponse(notes, "Catatan berhasil dimuat.");
  } catch (error) {
    return leadershipNoteOperationFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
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
    const note = await (await LeadershipNoteService.connect()).create(actor, input.data);
    return successResponse(note, "Catatan berhasil dibuat.", undefined, 201);
  } catch (error) {
    return leadershipNoteOperationFailure(error);
  }
}
