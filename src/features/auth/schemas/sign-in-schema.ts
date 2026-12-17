import { z } from "zod";

export const signInSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Masukkan NIS, NIP, atau username.")
    .max(64, "ID sekolah maksimal 64 karakter."),
  password: z.string().min(1, "Masukkan kata sandi."),
});

export type SignInValues = z.infer<typeof signInSchema>;
