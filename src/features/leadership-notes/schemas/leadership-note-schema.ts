import { z } from "zod";

export const leadershipNoteInputSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Isi judul catatan.")
      .max(100, "Judul maksimal 100 karakter."),
    description: z.string().trim().max(1200, "Keterangan maksimal 1.200 karakter.").default(""),
    status: z.enum(["open", "in_progress", "done"]).default("open"),
  })
  .strict();

export type LeadershipNoteInput = z.infer<typeof leadershipNoteInputSchema>;
