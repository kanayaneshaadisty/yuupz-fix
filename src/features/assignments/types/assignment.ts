export type AssignmentStatus = "draft" | "published" | "closed";
export type SubmissionStatus = "submitted" | "graded" | "returned";

export type RubricCriterion = {
  id: string;
  title: string;
  description: string;
  max_score: number;
};

export type RubricScore = {
  criterion_id: string;
  score: number;
  feedback: string;
};

export type AssignmentSubmission = {
  id: string;
  assignment_id: string;
  student_id: string;
  student_name?: string;
  identifier?: string;
  content: string;
  attachment_url: string;
  file_attachment?: {
    file_name: string;
    content_type: string;
    size_bytes: number;
    download_url: string;
  };
  status: SubmissionStatus;
  score: number | null;
  feedback: string;
  rubric_scores?: RubricScore[];
  submitted_at: string;
  graded_at: string | null;
};

export type AssignmentRecord = {
  id: string;
  course_id: string;
  course_name: string;
  author_id: string;
  title: string;
  instructions: string;
  due_at: string;
  max_score: number;
  rubric?: RubricCriterion[];
  status: AssignmentStatus;
  published_at: string | null;
  submission?: AssignmentSubmission;
  created_at: string;
  updated_at: string;
};

export type AssignmentReviewContext = Pick<
  AssignmentRecord,
  "id" | "course_id" | "course_name" | "title" | "due_at" | "max_score" | "rubric" | "status"
>;

export type AssignmentPage = {
  data: AssignmentRecord[];
  meta: { page: number; per_page: number; total: number; total_pages: number };
};

export type SubmissionPage = {
  data: AssignmentSubmission[];
  meta: { page: number; per_page: number; total: number; total_pages: number };
};
