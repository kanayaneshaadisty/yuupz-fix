import type {
  PracticeAnswer,
  PracticeAttemptStatus,
  PracticeQuestion,
} from "@/features/practice/types/practice";

export type OnlineExamStatus = "draft" | "published";
export type OnlineExamAttemptStatus = PracticeAttemptStatus | "expired";

export type OnlineExam = {
  id: string;
  course_id: string;
  course_name: string;
  title: string;
  instructions: string;
  open_at: string;
  close_at: string;
  duration_minutes: number;
  status: OnlineExamStatus;
  published_at: string | null;
  results_published_at: string | null;
  question_count: number;
  max_score: number;
  attempt_count?: number;
  attempt_id?: string | null;
  attempt_status?: OnlineExamAttemptStatus | null;
  score?: number | null;
  questions?: PracticeQuestion[];
};

export type OnlineExamPage = {
  data: OnlineExam[];
  meta: { page: number; per_page: number; total: number; total_pages: number };
};

export type OnlineExamAttempt = {
  id: string;
  exam_id: string;
  exam_title: string;
  instructions: string;
  status: OnlineExamAttemptStatus;
  started_at: string;
  deadline_at: string;
  remaining_seconds: number;
  max_score: number;
  score: number | null;
  results_published_at: string | null;
  questions?: PracticeQuestion[];
  answers?: PracticeAnswer[];
};

export type OnlineExamAttemptRow = {
  id: string;
  student_id: string;
  student_name: string;
  identifier: string;
  status: OnlineExamAttemptStatus;
  score: number | null;
  max_score: number;
  started_at: string;
  submitted_at: string | null;
};
