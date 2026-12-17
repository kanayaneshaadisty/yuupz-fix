import { requireSameOrigin } from "@/server/http/request";
import { successResponse } from "@/server/http/api-response";
import { materialOperationFailure } from "@/server/materials/material-http";
import { MaterialService } from "@/server/materials/material-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type AttachmentRouteContext = {
  params: Promise<{ materialId: string; attachmentId: string }>;
};

export async function GET(
  request: Request,
  context: AttachmentRouteContext,
): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { materialId, attachmentId } = await context.params;

  try {
    const file = await (
      await MaterialService.connect()
    ).getAttachment(actor, materialId, attachmentId);
    const inline = file.contentType.startsWith("image/");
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
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return materialOperationFailure(error);
  }
}

export async function DELETE(
  request: Request,
  context: AttachmentRouteContext,
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { materialId, attachmentId } = await context.params;

  try {
    await (await MaterialService.connect()).deleteAttachment(actor, materialId, attachmentId);
    return successResponse(null, "Lampiran berhasil dihapus.");
  } catch (error) {
    return materialOperationFailure(error);
  }
}
