import { requestApi } from "@/lib/api-client";
import type {
  UpdateAcademicYearInput,
  UpdateClassGroupInput,
  UpdateCourseInput,
  UpdateSubjectInput,
} from "@/features/academics/schemas/academic-schemas";
import type {
  AcademicYearRecord,
  ClassGroupRecord,
  CourseMembers,
  CourseRecord,
  EligibleMember,
  SubjectRecord,
} from "@/features/academics/types/academic";

export type CourseListFilters = {
  page: number;
  per_page: number;
  search: string;
};

export type MemberListFilters = {
  type: "teachers" | "students";
  page: number;
  per_page: number;
  search: string;
};

export type PaginatedResult<T> = {
  data: T[];
  meta: { page: number; per_page: number; total: number; total_pages: number };
};

export async function listAcademicYears(): Promise<AcademicYearRecord[]> {
  const result = await requestApi<AcademicYearRecord[]>("/api/academic-years");
  return result.data;
}

export async function createAcademicYear(input: {
  name: string;
  starts_on: string;
  ends_on: string;
  status: "active" | "inactive";
}): Promise<AcademicYearRecord> {
  const result = await requestApi<AcademicYearRecord>("/api/academic-years", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function updateAcademicYear(
  id: string,
  input: UpdateAcademicYearInput,
): Promise<AcademicYearRecord> {
  const result = await requestApi<AcademicYearRecord>(
    "/api/academic-years/" + encodeURIComponent(id),
    { method: "PATCH", body: JSON.stringify(input) },
  );
  return result.data;
}

export async function deleteAcademicYear(id: string): Promise<void> {
  await requestApi<null>("/api/academic-years/" + encodeURIComponent(id), { method: "DELETE" });
}

export async function listClassGroups(academicYearId?: string): Promise<ClassGroupRecord[]> {
  const query = new URLSearchParams();
  if (academicYearId) query.set("academic_year_id", academicYearId);
  const result = await requestApi<ClassGroupRecord[]>(
    `/api/class-groups${query.size ? `?${query.toString()}` : ""}`,
  );
  return result.data;
}

export async function createClassGroup(input: {
  academic_year_id: string;
  name: string;
  grade_level: number;
}): Promise<ClassGroupRecord> {
  const result = await requestApi<ClassGroupRecord>("/api/class-groups", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function updateClassGroup(
  id: string,
  input: UpdateClassGroupInput,
): Promise<ClassGroupRecord> {
  const result = await requestApi<ClassGroupRecord>(
    "/api/class-groups/" + encodeURIComponent(id),
    { method: "PATCH", body: JSON.stringify(input) },
  );
  return result.data;
}

export async function deleteClassGroup(id: string): Promise<void> {
  await requestApi<null>("/api/class-groups/" + encodeURIComponent(id), { method: "DELETE" });
}

export async function listSubjects(): Promise<SubjectRecord[]> {
  const result = await requestApi<SubjectRecord[]>("/api/subjects");
  return result.data;
}

export async function createSubject(input: {
  code: string;
  name: string;
}): Promise<SubjectRecord> {
  const result = await requestApi<SubjectRecord>("/api/subjects", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function updateSubject(
  id: string,
  input: UpdateSubjectInput,
): Promise<SubjectRecord> {
  const result = await requestApi<SubjectRecord>("/api/subjects/" + encodeURIComponent(id), {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function deleteSubject(id: string): Promise<void> {
  await requestApi<null>("/api/subjects/" + encodeURIComponent(id), { method: "DELETE" });
}

export async function listCourses(
  filters: CourseListFilters,
): Promise<PaginatedResult<CourseRecord>> {
  const query = new URLSearchParams({
    page: String(filters.page),
    per_page: String(filters.per_page),
    search: filters.search,
  });
  const result = await requestApi<CourseRecord[]>(`/api/courses?${query.toString()}`);
  const meta = result.meta ?? {};
  return {
    data: result.data,
    meta: {
      page: Number(meta.page ?? filters.page),
      per_page: Number(meta.per_page ?? filters.per_page),
      total: Number(meta.total ?? 0),
      total_pages: Number(meta.total_pages ?? 1),
    },
  };
}

export async function createCourse(input: {
  academic_year_id: string;
  class_group_id: string;
  subject_id: string;
  name: string;
}): Promise<CourseRecord> {
  const result = await requestApi<CourseRecord>("/api/courses", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function updateCourse(
  id: string,
  input: UpdateCourseInput,
): Promise<CourseRecord> {
  const result = await requestApi<CourseRecord>("/api/courses/" + encodeURIComponent(id), {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function deleteCourse(id: string): Promise<void> {
  await requestApi<null>("/api/courses/" + encodeURIComponent(id), { method: "DELETE" });
}

export async function getCourseMembers(courseId: string): Promise<CourseMembers> {
  const result = await requestApi<CourseMembers>(
    `/api/courses/${encodeURIComponent(courseId)}/members`,
  );
  return result.data;
}

export async function listEligibleMembers(
  courseId: string,
  filters: MemberListFilters,
): Promise<PaginatedResult<EligibleMember>> {
  const query = new URLSearchParams({
    type: filters.type,
    page: String(filters.page),
    per_page: String(filters.per_page),
    search: filters.search,
  });
  const result = await requestApi<EligibleMember[]>(
    `/api/courses/${encodeURIComponent(courseId)}/members/candidates?${query.toString()}`,
  );
  const meta = result.meta ?? {};
  return {
    data: result.data,
    meta: {
      page: Number(meta.page ?? filters.page),
      per_page: Number(meta.per_page ?? filters.per_page),
      total: Number(meta.total ?? 0),
      total_pages: Number(meta.total_pages ?? 1),
    },
  };
}

export async function assignTeachers(courseId: string, userIds: string[]): Promise<void> {
  await requestApi<null>(`/api/courses/${encodeURIComponent(courseId)}/teachers`, {
    method: "PUT",
    body: JSON.stringify({ user_ids: userIds }),
  });
}

export async function assignStudents(courseId: string, userIds: string[]): Promise<void> {
  await requestApi<null>(`/api/courses/${encodeURIComponent(courseId)}/students`, {
    method: "PUT",
    body: JSON.stringify({ user_ids: userIds }),
  });
}
