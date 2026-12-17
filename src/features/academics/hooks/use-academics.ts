"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as academicService from "@/features/academics/services/academic-service";
import type { CourseRecord } from "@/features/academics/types/academic";

export const academicKeys = {
  structure: ["academics", "structure"] as const,
  years: ["academics", "years"] as const,
  classes: (academicYearId = "all") => ["academics", "classes", academicYearId] as const,
  subjects: ["academics", "subjects"] as const,
  courses: ["academics", "courses"] as const,
  members: (courseId: string) => ["academics", "courses", courseId, "members"] as const,
  candidates: (courseId: string, filters: academicService.MemberListFilters) =>
    ["academics", "courses", courseId, "candidates", filters] as const,
};

export function useAcademicStructure() {
  const years = useQuery({
    queryKey: academicKeys.years,
    queryFn: academicService.listAcademicYears,
  });
  const classes = useQuery({
    queryKey: academicKeys.classes(),
    queryFn: () => academicService.listClassGroups(),
  });
  const subjects = useQuery({
    queryKey: academicKeys.subjects,
    queryFn: academicService.listSubjects,
  });
  return { years, classes, subjects };
}

export function useCourses(filters: academicService.CourseListFilters) {
  return useQuery({
    queryKey: [...academicKeys.courses, filters],
    queryFn: () => academicService.listCourses(filters),
    placeholderData: (previous) => previous,
  });
}

export function useAllCourses() {
  return useQuery({
    queryKey: [...academicKeys.courses, "all"],
    queryFn: async () => {
      const records: CourseRecord[] = [];
      let page = 1;
      let totalPages = 1;
      do {
        const result = await academicService.listCourses({ page, per_page: 100, search: "" });
        records.push(...result.data);
        totalPages = result.meta.total_pages;
        page += 1;
      } while (page <= totalPages);
      return records;
    },
  });
}

export function useCourseMembers(courseId: string, enabled = true) {
  return useQuery({
    queryKey: academicKeys.members(courseId),
    queryFn: () => academicService.getCourseMembers(courseId),
    enabled: Boolean(courseId) && enabled,
  });
}

export function useEligibleMembers(
  courseId: string,
  filters: academicService.MemberListFilters,
  enabled = true,
) {
  return useQuery({
    queryKey: academicKeys.candidates(courseId, filters),
    queryFn: () => academicService.listEligibleMembers(courseId, filters),
    enabled: Boolean(courseId) && enabled,
    placeholderData: (previous) => previous,
  });
}

export function useCreateAcademicYear() {
  return useAcademicMutation(academicService.createAcademicYear);
}

export function useCreateClassGroup() {
  return useAcademicMutation(academicService.createClassGroup);
}

export function useCreateSubject() {
  return useAcademicMutation(academicService.createSubject);
}

export function useCreateCourse() {
  return useAcademicMutation(academicService.createCourse);
}

export function useAssignCourseMembers(courseId: string) {
  const client = useQueryClient();
  const invalidate = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: academicKeys.members(courseId) }),
      client.invalidateQueries({ queryKey: ["academics", "courses"] }),
    ]);
  };
  return {
    teachers: useMutation({
      mutationFn: (userIds: string[]) => academicService.assignTeachers(courseId, userIds),
      onSuccess: invalidate,
    }),
    students: useMutation({
      mutationFn: (userIds: string[]) => academicService.assignStudents(courseId, userIds),
      onSuccess: invalidate,
    }),
  };
}

function useAcademicMutation<TInput, TOutput>(mutationFn: (input: TInput) => Promise<TOutput>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: academicKeys.structure });
      await client.invalidateQueries({ queryKey: academicKeys.years });
      await client.invalidateQueries({ queryKey: ["academics", "classes"] });
      await client.invalidateQueries({ queryKey: academicKeys.subjects });
      await client.invalidateQueries({ queryKey: academicKeys.courses });
    },
  });
}
