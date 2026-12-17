import type { Role } from "@/domain/identity/roles";
import { AcademicServiceError } from "@/server/academics/academic-errors";

const STRUCTURE_READ_ROLES: Role[] = ["admin", "teacher"];
const STRUCTURE_MANAGE_ROLES: Role[] = ["admin"];

export function assertCanReadAcademicStructure(role: Role): void {
  if (!STRUCTURE_READ_ROLES.includes(role)) {
    throw new AcademicServiceError(
      403,
      "ACADEMIC_ACCESS_DENIED",
      "Struktur akademik tidak tersedia untuk role ini.",
    );
  }
}

export function assertCanManageAcademicStructure(role: Role): void {
  if (!STRUCTURE_MANAGE_ROLES.includes(role)) {
    throw new AcademicServiceError(
      403,
      "ACADEMIC_MANAGEMENT_DENIED",
      "Perubahan struktur akademik hanya tersedia untuk administrator.",
    );
  }
}

export function isSchoolAdmin(role: Role): boolean {
  return role === "admin";
}

export function assertCanAssignStudents(role: Role): void {
  if (!isSchoolAdmin(role)) {
    throw new AcademicServiceError(
      403,
      "STUDENT_ASSIGNMENT_DENIED",
      "Hanya administrator yang dapat menetapkan siswa course.",
    );
  }
}

export function assertCanListEligibleStudents(role: Role): void {
  assertCanAssignStudents(role);
}
