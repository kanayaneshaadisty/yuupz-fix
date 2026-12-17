import type { UserRecord } from "@/features/users/types/user";

export type AcademicYearStatus = "active" | "inactive";

export type AcademicYearRecord = {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  status: AcademicYearStatus;
};

export type ClassGroupRecord = {
  id: string;
  academic_year_id: string;
  name: string;
  grade_level: number;
};

export type SubjectRecord = {
  id: string;
  code: string;
  name: string;
};

export type CourseRecord = {
  id: string;
  name: string;
  status: "active" | "inactive";
  academic_year: AcademicYearRecord;
  class_group: ClassGroupRecord;
  subject: SubjectRecord;
};

export type CourseMembers = {
  teachers: Pick<UserRecord, "id" | "identifier" | "full_name" | "role" | "status">[];
  students: Pick<UserRecord, "id" | "identifier" | "full_name" | "role" | "status">[];
};

export type EligibleMember = CourseMembers["teachers"][number];
