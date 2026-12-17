import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "ID data tidak valid.");
const nameSchema = z.string().trim().min(1, "Nama wajib diisi.");

export const createAcademicYearSchema = z
  .object({
    name: z.string().trim().min(1, "Nama tahun ajaran wajib diisi.").max(80),
    starts_on: z.iso.date("Tanggal mulai tidak valid."),
    ends_on: z.iso.date("Tanggal akhir tidak valid."),
    status: z.enum(["active", "inactive"]),
  })
  .refine((value) => value.ends_on >= value.starts_on, {
    path: ["ends_on"],
    message: "Tanggal akhir harus setelah atau sama dengan tanggal mulai.",
  });

export const createClassGroupSchema = z.object({
  academic_year_id: objectIdSchema,
  name: nameSchema.max(80),
  grade_level: z.coerce.number().int().min(1).max(12),
});

export const createSubjectSchema = z.object({
  code: z.string().trim().min(1, "Kode mata pelajaran wajib diisi.").max(32),
  name: z.string().trim().min(1, "Nama mata pelajaran wajib diisi.").max(120),
});

export const createCourseSchema = z.object({
  academic_year_id: objectIdSchema,
  class_group_id: objectIdSchema,
  subject_id: objectIdSchema,
  name: nameSchema.max(160),
});

export const assignMembersSchema = z.object({
  user_ids: z
    .array(objectIdSchema)
    .min(1, "Pilih setidaknya satu pengguna.")
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, "Daftar pengguna tidak boleh duplikat."),
});

export const courseListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).default(""),
});

export const eligibleMemberQuerySchema = z.object({
  type: z.enum(["teachers", "students"]),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).default(""),
});

export type CreateAcademicYearInput = z.infer<typeof createAcademicYearSchema>;
export type CreateClassGroupInput = z.infer<typeof createClassGroupSchema>;
export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type AssignMembersInput = z.infer<typeof assignMembersSchema>;
export type CourseListQuery = z.infer<typeof courseListQuerySchema>;
export type EligibleMemberQuery = z.infer<typeof eligibleMemberQuerySchema>;

export const updateAcademicYearSchema = createAcademicYearSchema;
export const updateClassGroupSchema = createClassGroupSchema;
export const updateSubjectSchema = createSubjectSchema;
export const updateCourseSchema = createCourseSchema.extend({
  status: z.enum(["active", "inactive"]),
});

export type UpdateAcademicYearInput = z.infer<typeof updateAcademicYearSchema>;
export type UpdateClassGroupInput = z.infer<typeof updateClassGroupSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
