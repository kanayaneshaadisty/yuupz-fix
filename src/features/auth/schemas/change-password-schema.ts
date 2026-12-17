import { z } from "zod";

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Masukkan kata sandi saat ini."),
    newPassword: z
      .string()
      .min(8, "Kata sandi baru minimal 8 karakter.")
      .refine(
        (value) => new TextEncoder().encode(value).byteLength <= 72,
        "Kata sandi baru maksimal 72 byte.",
      ),
    confirmation: z.string().min(1, "Ulangi kata sandi baru."),
  })
  .refine((values) => values.newPassword === values.confirmation, {
    message: "Konfirmasi kata sandi belum sama.",
    path: ["confirmation"],
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
