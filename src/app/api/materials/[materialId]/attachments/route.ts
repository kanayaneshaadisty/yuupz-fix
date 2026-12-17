import { Buffer } from "node:buffer";

import { MATERIAL_ATTACHMENT_LIMITS } from "@/features/materials/constants/material-limits";
import { isResponse, readSingleFile, requireSameOrigin } from "@/server/http/request";
import { failureResponse, successResponse } from "@/server/http/api-response";
import { materialOperationFailure } from "@/server/materials/material-http";
import { MaterialService } from "@/server/materials/material-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type MaterialRouteContext = { params: Promise<{ materialId: string }> };

export async function POST(request: Request, context: MaterialRouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  if (actor.role !== "teacher") {
    return failureResponse(
      {
        code: "MATERIAL_WRITE_DENIED",
        message: "Hanya guru atau kurikulum yang ditugaskan dapat mengelola materi.",
      },
      403,
    );
  }

  const file = await readSingleFile(
    request,
    MATERIAL_ATTACHMENT_LIMITS.bytesPerFile + MATERIAL_ATTACHMENT_LIMITS.multipartOverheadBytes,
  );
  if (isResponse(file)) return file;
  if (file.size > MATERIAL_ATTACHMENT_LIMITS.bytesPerFile) {
    return failureResponse(
      { code: "ATTACHMENT_SIZE_INVALID", message: "Ukuran lampiran maksimal 8 MiB." },
      413,
    );
  }

  const { materialId } = await context.params;
  try {
    const attachment = await (
      await MaterialService.connect()
    ).uploadAttachment(actor, materialId, file.name, Buffer.from(await file.arrayBuffer()));
    return successResponse(attachment, "Lampiran berhasil diunggah.", undefined, 201);
  } catch (error) {
    return materialOperationFailure(error);
  }
}
