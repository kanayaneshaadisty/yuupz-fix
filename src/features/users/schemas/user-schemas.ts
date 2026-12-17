import { z } from "zod";

const CREATEABLE_ROLES = [
  "teacher",
  "student",
  "headmaster",
  "curriculum_coordinator",
] as const;

const identifierSchema = z
  .string()
  .trim()
  .min(3, "Identifier minimal 3 karakter.")
  .max(64, "Identifier maksimal 64 karakter.")
  .regex(
    /^[a-z0-9][a-z0-9._-]*$/i,
    "Gunakan huruf, angka, titik, garis bawah, atau tanda hubung.",
  );

const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Nama minimal 2 karakter.")
  .max(160, "Nama maksimal 160 karakter.");

const temporaryPasswordSchema = z
  .string()
  .min(8, "Password sementara minimal 8 karakter.")
  .refine((value) => new TextEncoder().encode(value).byteLength <= 72, {
    message: "Password sementara maksimal 72 byte UTF-8.",
  });

export const createUserSchema = z.object({
  identifier: identifierSchema,
  full_name: fullNameSchema,
  role: z.enum(CREATEABLE_ROLES),
  temporary_password: temporaryPasswordSchema,
});

export const updateUserSchema = z
  .object({
    identifier: identifierSchema.optional(),
    full_name: fullNameSchema.optional(),
    status: z.enum(["active", "inactive"]).optional(),
  })
  .refine((input) => Object.values(input).some((value) => value !== undefined), {
    message: "Isi setidaknya satu data yang akan diperbarui.",
  });

export const editUserFormSchema = z.object({
  identifier: identifierSchema,
  full_name: fullNameSchema,
  status: z.enum(["active", "inactive"]),
});

export const resetUserCredentialSchema = z.object({
  temporary_password: temporaryPasswordSchema,
});

export const userListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).default(""),
  role: z.string().trim().max(32).default(""),
});

export const userWorkbookQuerySchema = userListQuerySchema.pick({ role: true, search: true });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ResetUserCredentialInput = z.infer<typeof resetUserCredentialSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
export type UserWorkbookQuery = z.infer<typeof userWorkbookQuerySchema>;
