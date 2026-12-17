import { assignmentOperationFailure } from "@/server/assignments/assignment-http";
import { AssignmentService } from "@/server/assignments/assignment-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type RouteContext = { params: Promise<{ submissionId: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;

  try {
    const { submissionId } = await context.params;
    const file = await (
      await AssignmentService.connect()
    ).getSubmissionAttachment(actor, submissionId);
    const asciiName = file.fileName.replace(/[^\x20-\x7e]|["\\;]/g, "_");
    const encodedName = encodeURIComponent(file.fileName).replace(
      /[!'()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    const body: Uint8Array<ArrayBuffer> = new Uint8Array(file.data.byteLength);
    body.set(file.data);

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return assignmentOperationFailure(error);
  }
}
