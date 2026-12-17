import type { Role } from "@/domain/identity/roles";

const ANALYTICS_ROLES = new Set<Role>(["admin", "teacher", "student"]);
const TEACHING_ROLES = new Set<Role>(["teacher"]);
const GRADE_REPORT_ROLES = new Set<Role>(["teacher", "headmaster", "curriculum_coordinator"]);

export function canAccessAnalytics(role: Role): boolean {
  return ANALYTICS_ROLES.has(role);
}

export function canAccessCourseLearning(role: Role): boolean {
  return TEACHING_ROLES.has(role);
}

export function canAccessGradeReport(role: Role): boolean {
  return GRADE_REPORT_ROLES.has(role);
}
