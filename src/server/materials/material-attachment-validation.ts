import { Buffer } from "node:buffer";

import { MATERIAL_ATTACHMENT_LIMITS } from "@/features/materials/constants/material-limits";
import { MaterialServiceError } from "@/server/materials/material-errors";

export { MATERIAL_ATTACHMENT_LIMITS } from "@/features/materials/constants/material-limits";

export type ValidatedAttachment = {
  fileName: string;
  contentType: string;
};

export function validateMaterialAttachment(
  fileName: string,
  data: Buffer,
): ValidatedAttachment {
  if (data.byteLength === 0 || data.byteLength > MATERIAL_ATTACHMENT_LIMITS.bytesPerFile) {
    throw new MaterialServiceError(
      413,
      "ATTACHMENT_SIZE_INVALID",
      "Ukuran lampiran harus lebih dari 0 dan maksimal 8 MiB.",
    );
  }

  const safeName = sanitizeAttachmentName(fileName);
  const extension = safeName.slice(safeName.lastIndexOf(".")).toLocaleLowerCase("en-US");

  if (extension === ".png") {
    const dimensions = pngDimensions(data);
    if (!dimensions || !isReasonableImageSize(dimensions.width, dimensions.height)) {
      throw invalidAttachmentType();
    }
    return { fileName: safeName, contentType: "image/png" };
  }

  if (extension === ".jpg" || extension === ".jpeg") {
    const dimensions = jpegDimensions(data);
    if (!dimensions || !isReasonableImageSize(dimensions.width, dimensions.height)) {
      throw invalidAttachmentType();
    }
    return { fileName: safeName, contentType: "image/jpeg" };
  }

  if (extension === ".pdf" && hasPdfHeader(data)) {
    return { fileName: safeName, contentType: "application/pdf" };
  }

  if (extension === ".docx" && isWordDocument(data)) {
    return {
      fileName: safeName,
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
  }

  throw invalidAttachmentType();
}

export function sanitizeAttachmentName(original: string): string {
  const name = original.replaceAll("\\", "/").split("/").at(-1) ?? "";
  const cleaned = Array.from(name)
    .filter((character) => !/[\u0000-\u001f\u007f-\u009f]/u.test(character))
    .join("")
    .trim();
  if (!cleaned || cleaned === "." || cleaned === "..") throw invalidAttachmentType();

  const extension = cleaned.includes(".") ? cleaned.slice(cleaned.lastIndexOf(".")) : "";
  const stem = extension ? cleaned.slice(0, -extension.length) : cleaned;
  const maxStem = MATERIAL_ATTACHMENT_LIMITS.fileNameCharacters - Array.from(extension).length;
  if (maxStem < 1) throw invalidAttachmentType();
  return `${Array.from(stem).slice(0, maxStem).join("")}${extension}`;
}

function isReasonableImageSize(width: number, height: number): boolean {
  return width > 0 && height > 0 && width * height <= MATERIAL_ATTACHMENT_LIMITS.imagePixels;
}

function pngDimensions(data: Buffer): { width: number; height: number } | null {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (data.length < 24 || !data.subarray(0, 8).equals(signature)) return null;
  if (data.toString("ascii", 12, 16) !== "IHDR") return null;
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

function jpegDimensions(data: Buffer): { width: number; height: number } | null {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  const frameMarkers = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
  ]);
  let offset = 2;

  while (offset < data.length - 4) {
    if (data[offset] !== 0xff) return null;
    while (data[offset] === 0xff) offset += 1;
    const marker = data[offset];
    offset += 1;
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > data.length) return null;
    const segmentLength = data.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > data.length) return null;
    if (frameMarkers.has(marker)) {
      if (segmentLength < 7) return null;
      return { height: data.readUInt16BE(offset + 3), width: data.readUInt16BE(offset + 5) };
    }
    offset += segmentLength;
  }

  return null;
}

function hasPdfHeader(data: Buffer): boolean {
  return data.subarray(0, Math.min(data.length, 1024)).includes(Buffer.from("%PDF-"));
}

function isWordDocument(data: Buffer): boolean {
  if (data.length < 22 || data.readUInt32LE(0) !== 0x04034b50) return false;
  const lowerBound = Math.max(0, data.length - 65_557);
  const endRecord = data.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (endRecord < lowerBound || endRecord + 22 > data.length) return false;

  const entryCount = data.readUInt16LE(endRecord + 10);
  const directoryOffset = data.readUInt32LE(endRecord + 16);
  if (entryCount === 0xffff || directoryOffset === 0xffffffff) return false;

  let offset = directoryOffset;
  const names = new Set<string>();
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > endRecord || data.readUInt32LE(offset) !== 0x02014b50) return false;
    const nameLength = data.readUInt16LE(offset + 28);
    const extraLength = data.readUInt16LE(offset + 30);
    const commentLength = data.readUInt16LE(offset + 32);
    const nameEnd = offset + 46 + nameLength;
    if (nameEnd + extraLength + commentLength > endRecord) return false;
    names.add(data.toString("utf8", offset + 46, nameEnd));
    offset = nameEnd + extraLength + commentLength;
  }

  return names.has("[Content_Types].xml") && names.has("word/document.xml");
}

function invalidAttachmentType(): MaterialServiceError {
  return new MaterialServiceError(
    415,
    "ATTACHMENT_TYPE_INVALID",
    "Format lampiran yang didukung: JPG, PNG, PDF, dan DOCX.",
  );
}
