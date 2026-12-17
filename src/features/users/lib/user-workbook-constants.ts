export const USER_IMPORT_HEADERS = [
  "Identitas",
  "Nama lengkap",
  "Peran",
  "Kata sandi sementara",
] as const;

export const USER_EXPORT_HEADERS = [
  "Nama lengkap",
  "Identitas",
  "Peran",
  "Status akun",
  "Dibuat pada",
] as const;

export const MAX_USER_IMPORT_ROWS = 100;
export const USER_TEMPLATE_ROWS = 100;

export const USER_IMPORT_EXAMPLE_ROW = [
  "0012345678",
  "Contoh Nama Siswa",
  "Siswa",
  "ContohSandi123",
] as const;

export const IMPORTABLE_USER_ROLES = {
  teacher: "Guru",
  student: "Siswa",
  headmaster: "Kepala Sekolah",
  curriculum_coordinator: "Kurikulum",
} as const;
