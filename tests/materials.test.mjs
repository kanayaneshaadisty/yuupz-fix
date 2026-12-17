import assert from "node:assert/strict";
import test from "node:test";

import {
  materialListQuerySchema,
  writeMaterialSchema,
} from "../src/features/materials/schemas/material-schemas.ts";
import {
  materialContentSchema,
  isSafeMaterialLink,
} from "../src/features/materials/lib/material-content.ts";
import {
  legacyMaterialContent,
  materialContentPlainText,
} from "../src/features/materials/lib/material-content-model.ts";
import { MATERIAL_ATTACHMENT_LIMITS } from "../src/features/materials/constants/material-limits.ts";
import {
  sanitizeAttachmentName,
  validateMaterialAttachment,
} from "../src/server/materials/material-attachment-validation.ts";
import { MaterialServiceError } from "../src/server/materials/material-errors.ts";
import { readMultipartFormData, readSingleFile } from "../src/server/http/request.ts";

const objectId = "000000000000000000000102";

test("material write and list schemas enforce the LMS limits", () => {
  const valid = {
    course_id: objectId,
    title: "  Pecahan dan Rasio  ",
    description: "Ringkasan",
    content: "Contoh langkah belajar.",
    position: "2",
  };
  const parsed = writeMaterialSchema.safeParse(valid);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.title, "Pecahan dan Rasio");
    assert.equal(parsed.data.position, 2);
  }

  assert.equal(writeMaterialSchema.safeParse({ ...valid, position: 1001 }).success, false);
  assert.equal(
    writeMaterialSchema.safeParse({ ...valid, course_id: "not-an-object-id" }).success,
    false,
  );
  assert.equal(writeMaterialSchema.safeParse({ ...valid, title: " " }).success, false);
  assert.equal(
    materialListQuerySchema.safeParse({ course_id: objectId, page: "2", per_page: "30" })
      .success,
    true,
  );
  assert.equal(materialListQuerySchema.safeParse({ status: "archived" }).success, false);
});

test("structured material content accepts safe blocks and rejects unsafe links or unknown fields", () => {
  const document = {
    version: 1,
    blocks: [
      { type: "heading", level: 2, text: "Konsep utama" },
      { type: "paragraph", text: "Penjelasan langkah demi langkah." },
      { type: "bullet_list", items: ["Baca contoh", "Kerjakan latihan"] },
      { type: "link", label: "Sumber belajar", href: "https://example.org/topic" },
    ],
  };
  assert.equal(materialContentSchema.safeParse(document).success, true);
  assert.equal(isSafeMaterialLink("javascript:alert(1)"), false);
  assert.equal(isSafeMaterialLink("//outside.example/path"), false);
  assert.equal(isSafeMaterialLink("/student/materials"), true);
  assert.equal(
    materialContentSchema.safeParse({
      version: 1,
      blocks: [{ type: "link", label: "Unsafe", href: "javascript:alert(1)" }],
    }).success,
    false,
  );
  assert.equal(
    materialContentSchema.safeParse({
      version: 1,
      blocks: [{ type: "paragraph", text: "Allowed text", html: "<script>" }],
    }).success,
    false,
  );
});

test("structured material content applies aggregate limits and preserves legacy paragraphs", () => {
  const oversized = {
    version: 1,
    blocks: Array.from({ length: 5 }, () => ({ type: "paragraph", text: "x".repeat(11000) })),
  };
  assert.equal(materialContentSchema.safeParse(oversized).success, false);

  const legacy = legacyMaterialContent("Bagian pertama.\n\nBagian kedua.");
  assert.equal(legacy.blocks.length, 2);
  assert.equal(materialContentPlainText(legacy), "Bagian pertama.\n\nBagian kedua.");
});

test("attachment validation verifies type signatures and sanitizes paths", () => {
  const pdf = Buffer.from("%PDF-1.7\nSample material", "utf8");
  const validated = validateMaterialAttachment("..\\folder\\lesson.pdf", pdf);
  assert.equal(validated.fileName, "lesson.pdf");
  assert.equal(validated.contentType, "application/pdf");
  assert.equal(sanitizeAttachmentName("../" + "a".repeat(200) + ".PNG").length, 180);

  assert.throws(
    () => validateMaterialAttachment("lesson.jpg", pdf),
    (error) => error instanceof MaterialServiceError && error.status === 415,
  );
  assert.throws(
    () => validateMaterialAttachment("empty.pdf", Buffer.alloc(0)),
    (error) => error instanceof MaterialServiceError && error.status === 413,
  );
  assert.equal(MATERIAL_ATTACHMENT_LIMITS.countPerMaterial, 5);
  assert.equal(MATERIAL_ATTACHMENT_LIMITS.bytesPerMaterial, 20 * 1024 * 1024);
});

test("PNG attachments reject unreasonable pixel dimensions", () => {
  const png = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
  png.write("IHDR", 12, "ascii");
  png.writeUInt32BE(5001, 16);
  png.writeUInt32BE(5000, 20);

  assert.throws(
    () => validateMaterialAttachment("oversized.png", png),
    (error) =>
      error instanceof MaterialServiceError && error.code === "ATTACHMENT_TYPE_INVALID",
  );
});

test("multipart file parsing caps the actual body and accepts one file field", async () => {
  const form = new FormData();
  form.set(
    "file",
    new File([Buffer.from("%PDF-1.7\nSample")], "sample.pdf", { type: "application/pdf" }),
  );
  const request = new Request("http://localhost/api/materials/id/attachments", {
    method: "POST",
    body: form,
  });
  const file = await readSingleFile(request, 1024);
  assert.ok(file instanceof File);
  assert.equal(file.name, "sample.pdf");

  const boundary = "YuupzBoundaryA1B2";
  const boundaryBody = [
    `--${boundary}`,
    'Content-Disposition: form-data; name="file"; filename="boundary.pdf"',
    "Content-Type: application/pdf",
    "",
    "%PDF-1.7\nBoundary sample",
    `--${boundary}--`,
    "",
  ].join("\r\n");
  const caseSensitiveBoundaryRequest = new Request(
    "http://localhost/api/materials/id/attachments",
    {
      method: "POST",
      headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
      body: boundaryBody,
    },
  );
  const boundaryFile = await readSingleFile(caseSensitiveBoundaryRequest, 1024);
  assert.ok(boundaryFile instanceof File);
  assert.equal(boundaryFile.name, "boundary.pdf");

  const oversizedRequest = new Request("http://localhost/api/materials/id/attachments", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=limited" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(2048));
        controller.close();
      },
    }),
    duplex: "half",
  });
  const rejected = await readSingleFile(oversizedRequest, 1024);
  assert.ok(rejected instanceof Response);
  assert.equal(rejected.status, 413);

  const multiple = new FormData();
  multiple.set("file", new File(["ok"], "one.pdf"));
  multiple.set("extra", "unexpected");
  const multipleRequest = new Request("http://localhost/api/materials/id/attachments", {
    method: "POST",
    body: multiple,
  });
  const invalid = await readSingleFile(multipleRequest, 1024);
  assert.ok(invalid instanceof Response);
  assert.equal(invalid.status, 400);
});

test("bounded multipart parsing preserves assignment fields and file parts", async () => {
  const form = new FormData();
  form.set("content", "Jawaban dari siswa");
  form.set("attachment_url", "https://example.org/berkas.pdf");
  form.set("file", new File([Buffer.from("%PDF-1.7\nSample")], "jawaban.pdf"));
  const request = new Request("http://localhost/api/assignments/id/submit", {
    method: "POST",
    body: form,
  });

  const parsed = await readMultipartFormData(request, 1024);
  assert.ok(parsed instanceof FormData);
  assert.equal(parsed.get("content"), "Jawaban dari siswa");
  assert.equal(parsed.get("attachment_url"), "https://example.org/berkas.pdf");
  const file = parsed.get("file");
  assert.ok(file instanceof File);
  assert.equal(file.name, "jawaban.pdf");
});
