import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "ID data tidak valid.");

export const assignmentListQuerySchema = z.object({
  course_id: objectIdSchema.optional(),
  search: z.string().trim().max(100).default(""),
  status: z.enum(["draft", "published", "closed"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

export const writeAssignmentSchema = z
  .object({
    course_id: objectIdSchema,
    title: z.string().trim().min(1, "Judul tugas wajib diisi.").max(180),
    instructions: z.string().trim().min(1, "Instruksi tugas wajib diisi.").max(20_000),
    due_at: z.iso.datetime({ offset: true }),
    max_score: z.coerce.number().finite().gt(0).max(10_000),
    rubric: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(60),
          title: z.string().trim().min(1).max(100),
          description: z.string().trim().max(500).default(""),
          max_score: z.number().finite().gt(0).max(10_000),
        }),
      )
      .max(12)
      .default([]),
  })
  .superRefine((value, context) => {
    const criterionIds = new Set<string>();
    for (const criterion of value.rubric) {
      if (criterionIds.has(criterion.id)) {
        context.addIssue({
          code: "custom",
          path: ["rubric"],
          message: "Setiap kriteria rubrik harus memiliki ID unik.",
        });
        break;
      }
      criterionIds.add(criterion.id);
    }
    if (
      value.rubric.length > 0 &&
      Math.abs(
        value.rubric.reduce((sum, criterion) => sum + criterion.max_score, 0) - value.max_score,
      ) > 0.01
    ) {
      context.addIssue({
        code: "custom",
        path: ["rubric"],
        message: "Jumlah poin rubrik harus sama dengan skor maksimal tugas.",
      });
    }
  });

export const submitAssignmentSchema = z.object({
  content: z.string().trim().min(1, "Jawaban tidak boleh kosong.").max(30_000),
  attachment_url: z.string().trim().max(1_000).default(""),
});

export const submitAssignmentFieldsSchema = z.object({
  content: z.string().trim().max(30_000).default(""),
  attachment_url: z.string().trim().max(1_000).default(""),
});

export const gradeSubmissionSchema = z.object({
  score: z.coerce.number().finite().min(0).max(10_000),
  feedback: z.string().trim().max(10_000).default(""),
  rubric_scores: z
    .array(
      z.object({
        criterion_id: z.string().trim().min(1).max(60),
        score: z.number().finite().min(0).max(10_000),
        feedback: z.string().trim().max(1_000).default(""),
      }),
    )
    .max(12)
    .optional(),
});

export const returnSubmissionSchema = z.object({
  feedback: z.string().trim().min(1, "Arahan revisi wajib diisi.").max(10_000),
});

export const submissionListQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  submission_id: objectIdSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

export type AssignmentListQuery = z.infer<typeof assignmentListQuerySchema>;
export type WriteAssignmentInput = z.infer<typeof writeAssignmentSchema>;
export type SubmitAssignmentInput = z.infer<typeof submitAssignmentFieldsSchema>;
export type GradeSubmissionInput = z.infer<typeof gradeSubmissionSchema>;
export type ReturnSubmissionInput = z.infer<typeof returnSubmissionSchema>;
export type SubmissionListQuery = z.infer<typeof submissionListQuerySchema>;
