import type {
  GradeReportResult,
  GradeReportResultStatus,
} from "@/features/analytics/types/analytics";

type SubmissionGradeState = {
  id?: string;
  status: string;
  score?: number | null;
};

export function gradeReportResult(
  assessmentId: string,
  submission?: SubmissionGradeState,
  includeSubmissionId = false,
): GradeReportResult {
  if (!submission) {
    return { assessment_id: assessmentId, status: "not_submitted", score: null };
  }

  const status: GradeReportResultStatus =
    submission.status === "returned"
      ? "needs_revision"
      : submission.status === "graded" &&
          typeof submission.score === "number" &&
          Number.isFinite(submission.score)
        ? "graded"
        : "awaiting_grading";

  return {
    assessment_id: assessmentId,
    status,
    score: status === "graded" ? (submission.score as number) : null,
    ...(includeSubmissionId && submission.id ? { submission_id: submission.id } : {}),
  };
}
