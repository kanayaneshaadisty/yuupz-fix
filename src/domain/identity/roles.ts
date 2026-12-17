export const ROLES = [
  "admin",
  "teacher",
  "student",
  "headmaster",
  "curriculum_coordinator",
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  teacher: "Guru",
  student: "Siswa",
  headmaster: "Kepala Sekolah",
  curriculum_coordinator: "Kurikulum",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && ROLES.includes(value as Role);
}
