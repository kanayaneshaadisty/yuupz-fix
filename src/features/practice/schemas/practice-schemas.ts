import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "ID data tidak valid.");

const optionSchema = z.object({
  content: z.string().trim().min(1, "Isi pilihan jawaban wajib diisi.").max(2_000),
  is_correct: z.boolean().default(false),
});

export const practiceQuestionSchema = z.object({
  prompt: z.string().trim().min(1, "Pertanyaan wajib diisi.").max(10_000),
  explanation: z.string().trim().max(5_000).default(""),
  points: z.number().finite().gt(0).max(1_000),
  options: z.array(optionSchema).min(2).max(6),
});

export const practiceQuestionSetSchema = z
  .array(practiceQuestionSchema)
  .min(1)
  .max(50)
  .superRefine((questions, context) => {
    let totalPoints = 0;
    questions.forEach((question, index) => {
      const correctOptions = question.options.filter((option) => option.is_correct).length;
      if (correctOptions !== 1) {
        context.addIssue({
          code: "custom",
          path: [index, "options"],
          message: "Tandai tepat satu pilihan sebagai jawaban benar.",
        });
      }
      totalPoints += question.points;
    });
    if (!Number.isFinite(totalPoints) || totalPoints > 10_000) {
      context.addIssue({
        code: "custom",
        path: [],
        message: "Total poin maksimal 10.000.",
      });
    }
  });

export const practiceListQuerySchema = z.object({
  course_id: objectIdSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

export const practiceWriteSchema = z.object({
  course_id: objectIdSchema,
  material_id: objectIdSchema.nullable().optional().default(null),
  title: z.string().trim().min(1, "Judul kuis wajib diisi.").max(180),
  instructions: z.string().trim().max(2_000).default(""),
  position: z.number().int().min(1).max(1_000),
  max_attempts: z.number().int().min(1).max(99),
  questions: practiceQuestionSetSchema,
});

export const practiceSubmitSchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: objectIdSchema,
        selected_option_id: z
          .union([objectIdSchema, z.literal("")])
          .optional()
          .default(""),
      }),
    )
    .max(50)
    .default([])
    .superRefine((answers, context) => {
      const ids = answers.map((answer) => answer.question_id);
      if (new Set(ids).size !== ids.length) {
        context.addIssue({
          code: "custom",
          message: "Setiap pertanyaan hanya boleh dijawab sekali.",
        });
      }
    }),
});

export type PracticeListQuery = z.infer<typeof practiceListQuerySchema>;
export type PracticeWriteInput = z.infer<typeof practiceWriteSchema>;
export type PracticeSubmitInput = z.infer<typeof practiceSubmitSchema>;
