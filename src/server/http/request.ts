import { failureResponse } from "@/server/http/api-response";

export const MAX_JSON_BODY_BYTES = 1024 * 1024;

export function requireSameOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  let trusted = false;
  try {
    trusted = origin !== null && new URL(origin).origin === new URL(request.url).origin;
  } catch {
    trusted = false;
  }

  return trusted
    ? null
    : failureResponse(
        { code: "INVALID_ORIGIN", message: "Permintaan tidak dapat diproses dari sumber ini." },
        403,
      );
}

export async function readJson(
  request: Request,
  maxBodyBytes = MAX_JSON_BODY_BYTES,
): Promise<unknown | Response> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
    return failureResponse(
      { code: "REQUEST_BODY_TOO_LARGE", message: "Ukuran permintaan melebihi batas." },
      413,
    );
  }

  if (!request.body) {
    return failureResponse(
      { code: "INVALID_JSON", message: "Isi permintaan bukan JSON valid." },
      400,
    );
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      totalBytes += chunk.value.byteLength;
      if (totalBytes > maxBodyBytes) {
        await reader.cancel().catch(() => undefined);
        return failureResponse(
          { code: "REQUEST_BODY_TOO_LARGE", message: "Ukuran permintaan melebihi batas." },
          413,
        );
      }
      chunks.push(chunk.value);
    }
  } catch {
    return failureResponse(
      { code: "INVALID_JSON", message: "Isi permintaan bukan JSON valid." },
      400,
    );
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)) as unknown;
  } catch {
    return failureResponse(
      { code: "INVALID_JSON", message: "Isi permintaan bukan JSON valid." },
      400,
    );
  }
}

export function isResponse(value: unknown): value is Response {
  return value instanceof Response;
}

export async function readMultipartFormData(
  request: Request,
  maxBodyBytes: number,
): Promise<FormData | Response> {
  const contentType = request.headers.get("content-type") ?? "";
  const declaredLength = Number(request.headers.get("content-length"));
  if (!/^multipart\/form-data\s*;/i.test(contentType)) {
    return failureResponse(
      { code: "MULTIPART_REQUIRED", message: "Unggahan harus menggunakan formulir file." },
      415,
    );
  }
  if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
    return failureResponse(
      { code: "REQUEST_BODY_TOO_LARGE", message: "Ukuran unggahan melebihi batas." },
      413,
    );
  }
  if (!request.body) {
    return failureResponse(
      { code: "ATTACHMENT_REQUIRED", message: "Pilih satu file lampiran untuk diunggah." },
      400,
    );
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      totalBytes += chunk.value.byteLength;
      if (totalBytes > maxBodyBytes) {
        await reader.cancel().catch(() => undefined);
        return failureResponse(
          { code: "REQUEST_BODY_TOO_LARGE", message: "Ukuran unggahan melebihi batas." },
          413,
        );
      }
      chunks.push(chunk.value);
    }
  } catch {
    return failureResponse(
      { code: "ATTACHMENT_READ_FAILED", message: "File lampiran tidak dapat dibaca." },
      400,
    );
  } finally {
    reader.releaseLock();
  }

  let formData: FormData;
  try {
    const blobParts = chunks.map((chunk) => {
      const copy = new Uint8Array(chunk.byteLength);
      copy.set(chunk);
      return copy.buffer;
    });
    formData = await new Response(new Blob(blobParts), {
      headers: { "Content-Type": contentType },
    }).formData();
  } catch {
    return failureResponse(
      { code: "ATTACHMENT_REQUIRED", message: "Pilih satu file lampiran untuk diunggah." },
      400,
    );
  }

  return formData;
}

export async function readSingleFile(
  request: Request,
  maxBodyBytes: number,
): Promise<File | Response> {
  const formData = await readMultipartFormData(request, maxBodyBytes);
  if (formData instanceof Response) return formData;

  const entries = [...formData.entries()];
  const file = entries[0]?.[1];
  if (entries.length !== 1 || entries[0]?.[0] !== "file" || !(file instanceof File)) {
    return failureResponse(
      { code: "ATTACHMENT_REQUIRED", message: "Pilih satu file lampiran untuk diunggah." },
      400,
    );
  }

  return file;
}
