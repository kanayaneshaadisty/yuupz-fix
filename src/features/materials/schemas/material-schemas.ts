import { z } from "zod";

import { materialContentSchema } from "@/features/materials/lib/material-content";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "ID data tidak valid.");

export const writeMaterialSchema = z.object({
  course_id: objectIdSchema,
  title: z.string().trim().min(1, "Judul materi wajib diisi.").max(180),
  description: z.string().trim().max(5000).default(""),
  content: z.string().trim().min(1, "Konten materi wajib diisi.").max(50000),
  content_json: materialContentSchema.optional(),
  estimated_minutes: z.coerce.number().int().min(1).max(360).optional(),
  position: z.coerce.number().int().min(1).max(1000),
});

export const materialListQuerySchema = z.object({
  course_id: objectIdSchema.optional(),
  search: z.string().trim().max(100).default(""),
  status: z.enum(["draft", "published"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

export type WriteMaterialInput = z.infer<typeof writeMaterialSchema>;
export type MaterialListQuery = z.infer<typeof materialListQuerySchema>;
