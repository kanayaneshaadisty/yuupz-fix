"use client";

import { useQuery } from "@tanstack/react-query";

import * as analyticsService from "@/features/analytics/services/analytics-service";

export function useDashboard() {
  return useQuery({
    queryKey: ["analytics", "dashboard"],
    queryFn: analyticsService.getDashboard,
  });
}

export function useCourseLearning(courseId: string) {
  return useQuery({
    queryKey: ["analytics", "course-learning", courseId],
    queryFn: () => analyticsService.getCourseLearning(courseId),
    enabled: Boolean(courseId),
  });
}

export function useGradeReport(courseId = "") {
  return useQuery({
    queryKey: ["analytics", "grade-report", courseId],
    queryFn: () => analyticsService.getGradeReport(courseId || undefined),
    placeholderData: (previous) => previous,
  });
}
