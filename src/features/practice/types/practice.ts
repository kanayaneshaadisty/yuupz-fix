export type PracticeStatus = "draft" | "published" | "archived";
export type PracticeAttemptStatus = "in_progress" | "submitted";

export type PracticeOption = {
  id: string;
  content: string;
  position: number;
  is_correct?: boolean;
};

export type PracticeQuestion = {
  id: string;
  prompt: string;
  points: number;
  position: number;
  explanation?: string;
  options: PracticeOption[];
};

export type PracticeQuiz = {
  id: string;
  course_id: string;
  course_name: string;
  material_id?: string | null;
  author_id?: string;
  title: string;
  instructions: string;
  position: number;
  max_attempts: number;
  status: PracticeStatus;
  published_at: string | null;
  question_count: number;
  max_score: number;
  attempt_count?: number;
  best_score?: number | null;
  questions: PracticeQuestion[];
  created_at: string;
  updated_at: string;
};

export type PracticePage = {
  data: PracticeQuiz[];
  meta: { page: number; per_page: number; total: number; total_pages: number };
};

export type PracticeAnswer = {
  question_id: string;
  selected_option_id: string | null;
  correct_option_id: string;
  is_correct: boolean;
  points_earned: number;
  points: number;
  explanation: string;
};

export type PracticeAttempt = {
  id: string;
  quiz_id: string;
  quiz_title: string;
  attempt_number: number;
  status: PracticeAttemptStatus;
  score: number | null;
  max_score: number;
  started_at: string;
  submitted_at: string | null;
  questions?: PracticeQuestion[];
  answers?: PracticeAnswer[];
};

export type StartPracticeAttempt = {
  id: string;
  quiz_id: string;
  attempt_number: number;
  status: PracticeAttemptStatus;
  started_at: string;
  questions: PracticeQuestion[];
};
