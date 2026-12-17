import { z } from "zod";

import { materialContentPlainText } from "@/features/materials/lib/material-content-model";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "ID lampiran gambar tidak valid.");
const textSchema = z.string().max(12000);
const urlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(
    isSafeMaterialLink,
    "Tautan hanya mendukung alamat halaman, HTTP, HTTPS, atau email.",
  );

const materialContentBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("paragraph"), text: textSchema }).strict(),
  z
    .object({
      type: z.literal("heading"),
      level: z.union([z.literal(2), z.literal(3)]),
      text: textSchema,
    })
    .strict(),
  z
    .object({ type: z.literal("bullet_list"), items: z.array(textSchema).min(1).max(100) })
    .strict(),
  z
    .object({ type: z.literal("ordered_list"), items: z.array(textSchema).min(1).max(100) })
    .strict(),
  z.object({ type: z.literal("quote"), text: textSchema }).strict(),
  z
    .object({
      type: z.literal("link"),
      label: z.string().trim().min(1).max(500),
      href: urlSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("image"),
      attachment_id: objectIdSchema,
      alt: z.string().trim().min(1, "Deskripsi gambar wajib diisi.").max(500),
      caption: z.string().trim().max(500),
    })
    .strict(),
  z.object({ type: z.literal("divider") }).strict(),
]);

export const materialContentSchema = z
  .object({
    version: z.literal(1),
    blocks: z.array(materialContentBlockSchema).min(1).max(150),
  })
  .strict()
  .superRefine((document, context) => {
    const serialized = JSON.stringify(document);
    const text = materialContentPlainText(document);
    if (new TextEncoder().encode(serialized).byteLength > 100 * 1024) {
      context.addIssue({
        code: "custom",
        path: ["blocks"],
        message: "Konten terstruktur maksimal 100 KiB.",
      });
    }
    if (text.length > 50_000) {
      context.addIssue({
        code: "custom",
        path: ["blocks"],
        message: "Teks materi maksimal 50.000 karakter.",
      });
    }
    if (!text.trim()) {
      context.addIssue({
        code: "custom",
        path: ["blocks"],
        message: "Isi materi wajib diisi.",
      });
    }
  });

export function isSafeMaterialLink(value: string): boolean {
  if (value.length > 2048 || value.startsWith("//") || /[\u0000-\u001f\u007f]/u.test(value)) {
    return false;
  }
  if (value.includes("\\")) return false;
  if (value.startsWith("/") || value.startsWith("#") || value.startsWith("?")) return true;
  try {
    const url = new URL(value);
    return (
      ["http:", "https:", "mailto:"].includes(url.protocol) && !url.username && !url.password
    );
  } catch {
    return false;
  }
}
