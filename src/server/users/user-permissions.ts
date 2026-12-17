import type { Role } from "@/domain/identity/roles";
import { UserServiceError } from "@/server/users/user-errors";

const ADMIN_MANAGED_ROLES: Role[] = [
  "teacher",
  "student",
  "headmaster",
  "curriculum_coordinator",
];

export function visibleUserRoles(role: Role): Role[] {
  return role === "admin" ? ADMIN_MANAGED_ROLES : [];
}

export function createableUserRoles(role: Role): Role[] {
  return role === "admin" ? ADMIN_MANAGED_ROLES : [];
}

export function assertUserDirectoryAccess(role: Role): void {
  if (role !== "admin") {
    throw new UserServiceError(
      403,
      "USER_ACCESS_DENIED",
      "Pengelolaan akun hanya tersedia untuk administrator.",
    );
  }
}

export function resolveRoleFilter(role: Role, filter?: string): Role[] {
  assertUserDirectoryAccess(role);
  if (!filter) return ADMIN_MANAGED_ROLES;
  if (filter === "teaching_staff") return ["teacher"];
  if (!ADMIN_MANAGED_ROLES.includes(filter as Role)) {
    throw new UserServiceError(
      403,
      "ROLE_ACCESS_DENIED",
      "Role yang diminta berada di luar cakupan akun yang dapat dikelola.",
    );
  }
  return [filter as Role];
}

export function assertCanCreateRole(actorRole: Role, targetRole: Role): void {
  if (actorRole !== "admin" || !ADMIN_MANAGED_ROLES.includes(targetRole)) {
    throw new UserServiceError(
      403,
      "ROLE_ASSIGNMENT_DENIED",
      "Administrator hanya dapat membuat akun guru, siswa, kepala sekolah, atau kurikulum.",
    );
  }
}

export function assertCanManageTarget(actorRole: Role, targetRole: Role): void {
  if (actorRole !== "admin" || !ADMIN_MANAGED_ROLES.includes(targetRole)) {
    throw new UserServiceError(
      403,
      "ACCOUNT_MANAGEMENT_DENIED",
      "Administrator hanya dapat mengelola akun guru, siswa, kepala sekolah, atau kurikulum.",
    );
  }
}
