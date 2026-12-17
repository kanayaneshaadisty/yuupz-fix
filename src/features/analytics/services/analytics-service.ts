import { requestApi } from "@/lib/api-client";
import type {
  DashboardData,
  CourseLearningSummary,
  GradeReportData,
} from "@/features/analytics/types/analytics";

export async function getDashboard(): Promise<DashboardData> {
  const response = await requestApi<DashboardData>("/api/analytics/dashboard");
  return response.data;
}

export async function getCourseLearning(courseId: string): Promise<CourseLearningSummary> {
  const response = await requestApi<CourseLearningSummary>(
    `/api/analytics/courses/${encodeURIComponent(courseId)}/learning`,
  );
  return response.data;
}

export async function getGradeReport(courseId?: string): Promise<GradeReportData> {
  const query = courseId ? `?course_id=${encodeURIComponent(courseId)}` : "";
  const response = await requestApi<GradeReportData>(`/api/analytics/grade-report${query}`);
  return response.data;
}
