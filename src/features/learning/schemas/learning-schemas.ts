import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "ID data tidak valid.");

export const announcementListQuerySchema = z.object({
  course_id: objectIdSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

export const announcementWriteSchema = z.object({
  course_id: objectIdSchema,
  title: z.string().trim().min(1, "Judul pengumuman wajib diisi.").max(180),
  body: z.string().trim().min(1, "Isi pengumuman wajib diisi.").max(5_000),
  priority: z.enum(["normal", "important"]),
  scheduled_at: z.iso.datetime({ offset: true }).nullable().optional().default(null),
});

export const learningCalendarQuerySchema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .superRefine(({ from, to }, context) => {
    const start = dateOnlyAsUtc(from);
    const end = dateOnlyAsUtc(to);
    if (!start || !end) {
      context.addIssue({
        code: "custom",
        path: ["from"],
        message: "Tanggal kalender tidak valid.",
      });
      return;
    }
    if (end < start || end - start > 89 * 24 * 60 * 60 * 1_000) {
      context.addIssue({
        code: "custom",
        path: ["to"],
        message: "Rentang kalender harus berurutan dan maksimal 90 hari.",
      });
    }
  });

export type AnnouncementListQuery = z.infer<typeof announcementListQuerySchema>;
export type AnnouncementWriteInput = z.infer<typeof announcementWriteSchema>;
export type LearningCalendarQuery = z.infer<typeof learningCalendarQuerySchema>;

function dateOnlyAsUtc(value: string): number | null {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date.getTime()
    : null;
}
