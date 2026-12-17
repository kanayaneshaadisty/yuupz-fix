import type { Role } from "@/domain/identity/roles";
import type { RubricCriterion } from "@/features/assignments/types/assignment";

export type DashboardMetric = { key: string; label: string; value: number };
export type DashboardTask = {
  id: string;
  kind: "assignment" | "grading";
  title: string;
  context: string;
  status: "pending" | "overdue" | "needs_grading";
  count: number;
  attention_at: string | null;
};
export type GradeSummaryRow = {
  course_id: string;
  course_name: string;
  academic_year_name: string;
  class_name: string;
  subject_name: string;
  graded_count: number;
  average_percentage: number | null;
};
export type GradeReportResultStatus =
  "not_submitted" | "awaiting_grading" | "needs_revision" | "expired" | "graded";
export type GradeReportAssessment = {
  id: string;
  source_type: "assignment" | "online_exam";
  title: string;
  max_score: number;
  review_context?: {
    due_at: string;
    status: "published" | "closed";
    rubric: RubricCriterion[];
  };
};
export type GradeReportResult = {
  assessment_id: string;
  status: GradeReportResultStatus;
  score: number | null;
  submission_id?: string;
};
export type GradeReportStudent = {
  id: string;
  full_name: string;
  identifier: string;
  results: GradeReportResult[];
};
export type GradeReportCourseOption = {
  course_id: string;
  course_name: string;
  academic_year_name: string;
  class_name: string;
  subject_name: string;
  teacher_names: string[];
};
export type GradeReportCourse = GradeReportCourseOption & {
  assessments: GradeReportAssessment[];
  students: GradeReportStudent[];
};
export type GradeReportTeacher = {
  full_name: string;
  active_course_count: number;
};
export type TeacherGradeReport = {
  role: "teacher";
  courses: GradeReportCourseOption[];
  selected_course: GradeReportCourse | null;
};
export type CurriculumGradeReport = {
  role: "curriculum_coordinator";
  teachers: GradeReportTeacher[];
  courses: GradeReportCourseOption[];
  selected_course: GradeReportCourse | null;
};
export type HeadmasterGradeReport = {
  role: "headmaster";
  grade_summary: GradeSummaryRow[];
};
export type GradeReportData =
  TeacherGradeReport | CurriculumGradeReport | HeadmasterGradeReport;
export type DashboardData = {
  role: Role;
  metrics: DashboardMetric[];
  tasks: DashboardTask[];
  grade_summary?: GradeSummaryRow[];
};

export type CourseLearningSummary = {
  course_id: string;
  course_name: string;
  enrolled_students: number;
  published_materials: number;
  material_completions: number;
  material_completion_rate: number;
  published_assignments: number;
  assignment_submissions: number;
  graded_submissions: number;
  assignment_submission_rate: number;
  published_quizzes: number;
  quiz_attempts: number;
  quiz_average_percent: number;
};
