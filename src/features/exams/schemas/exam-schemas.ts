import { z } from "zod";

import { practiceQuestionSetSchema } from "@/features/practice/schemas/practice-schemas";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "ID data tidak valid.");

export const examListQuerySchema = z.object({
  course_id: objectIdSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

export const examWriteSchema = z
  .object({
    course_id: objectIdSchema,
    title: z.string().trim().min(1, "Judul ujian wajib diisi.").max(180),
    instructions: z.string().trim().max(2_000).default(""),
    open_at: z.iso.datetime({ offset: true }),
    close_at: z.iso.datetime({ offset: true }),
    duration_minutes: z.number().int().min(1).max(1_440),
    questions: practiceQuestionSetSchema,
  })
  .superRefine((value, context) => {
    if (new Date(value.close_at) <= new Date(value.open_at)) {
      context.addIssue({
        code: "custom",
        path: ["close_at"],
        message: "Waktu tutup harus setelah waktu buka.",
      });
    }
  });

export type ExamListQuery = z.infer<typeof examListQuerySchema>;
export type ExamWriteInput = z.infer<typeof examWriteSchema>;
