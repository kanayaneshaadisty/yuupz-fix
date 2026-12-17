import { Buffer } from "node:buffer";

import { MATERIAL_ATTACHMENT_LIMITS } from "@/features/materials/constants/material-limits";
import { submitAssignmentSchema } from "@/features/assignments/schemas/assignment-schemas";
import { submitAssignmentFieldsSchema } from "@/features/assignments/schemas/assignment-schemas";
import { failureResponse, successResponse } from "@/server/http/api-response";
import {
  isResponse,
  readJson,
  readMultipartFormData,
  requireSameOrigin,
} from "@/server/http/request";
import {
  assignmentOperationFailure,
  assignmentValidationFailure,
} from "@/server/assignments/assignment-http";
import { AssignmentService } from "@/server/assignments/assignment-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

type RouteContext = { params: Promise<{ assignmentId: string }> };

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const contentType = request.headers.get("content-type") ?? "";
  let input: ReturnType<typeof submitAssignmentSchema.safeParse>;
  let file: { fileName: string; data: Buffer } | undefined;

  if (/^multipart\/form-data\s*;/i.test(contentType)) {
    const formData = await readMultipartFormData(
      request,
      MATERIAL_ATTACHMENT_LIMITS.bytesPerFile +
        MATERIAL_ATTACHMENT_LIMITS.multipartOverheadBytes,
    );
    if (isResponse(formData)) return formData;

    const values = new Map<string, FormDataEntryValue>();
    for (const [name, value] of formData.entries()) {
      if (!["content", "attachment_url", "file"].includes(name) || values.has(name)) {
        return assignmentValidationFailure("Data pengumpulan tidak valid.");
      }
      values.set(name, value);
    }

    const content = values.get("content") ?? "";
    const attachmentUrl = values.get("attachment_url") ?? "";
    const fileValue = values.get("file");
    if (typeof content !== "string" || typeof attachmentUrl !== "string") {
      return assignmentValidationFailure("Data pengumpulan tidak valid.");
    }
    if (fileValue !== undefined && !(fileValue instanceof File)) {
      return assignmentValidationFailure("Pilih satu file lampiran yang valid.");
    }
    if (fileValue instanceof File && fileValue.name) {
      if (fileValue.size > MATERIAL_ATTACHMENT_LIMITS.bytesPerFile) {
        return failureResponse(
          { code: "ATTACHMENT_SIZE_INVALID", message: "Ukuran lampiran maksimal 8 MiB." },
          413,
        );
      }
      file = { fileName: fileValue.name, data: Buffer.from(await fileValue.arrayBuffer()) };
    }

    const fields = { content, attachment_url: attachmentUrl };
    input = file
      ? submitAssignmentFieldsSchema.safeParse(fields)
      : submitAssignmentSchema.safeParse(fields);
  } else {
    const body = await readJson(request);
    if (isResponse(body)) return body;
    input = submitAssignmentSchema.safeParse(body);
  }

  if (!input.success) {
    return assignmentValidationFailure(
      input.error.issues[0]?.message ?? "Data pengumpulan tidak valid.",
    );
  }
  try {
    const { assignmentId } = await context.params;
    await (await AssignmentService.connect()).submit(actor, assignmentId, input.data, file);
    return successResponse(null, "Tugas berhasil dikumpulkan.");
  } catch (error) {
    return assignmentOperationFailure(error);
  }
}
