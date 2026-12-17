import { requestApi } from "@/lib/api-client";
import type {
  PracticeAttempt,
  PracticePage,
  PracticeQuiz,
  StartPracticeAttempt,
} from "@/features/practice/types/practice";

export type PracticeFilters = { courseId?: string; page: number; per_page: number };
export type PracticeWriteInput = {
  course_id: string;
  material_id: string | null;
  title: string;
  instructions: string;
  position: number;
  max_attempts: number;
  questions: {
    prompt: string;
    explanation: string;
    points: number;
    options: { content: string; is_correct: boolean }[];
  }[];
};
export type PracticeSubmitInput = {
  answers: { question_id: string; selected_option_id: string }[];
};

function query(filters: PracticeFilters): string {
  const params = new URLSearchParams({
    page: String(filters.page),
    per_page: String(filters.per_page),
  });
  if (filters.courseId) params.set("course_id", filters.courseId);
  return params.toString();
}

export async function listPracticeQuizzes(filters: PracticeFilters): Promise<PracticePage> {
  const result = await requestApi<PracticeQuiz[]>(`/api/practice-quizzes?${query(filters)}`);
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

export async function getPracticeQuiz(id: string): Promise<PracticeQuiz> {
  return (await requestApi<PracticeQuiz>(`/api/practice-quizzes/${encodeURIComponent(id)}`))
    .data;
}

export async function savePracticeQuiz(
  id: string | undefined,
  input: PracticeWriteInput,
): Promise<PracticeQuiz> {
  const result = await requestApi<PracticeQuiz>(
    id ? `/api/practice-quizzes/${encodeURIComponent(id)}` : "/api/practice-quizzes",
    { method: id ? "PUT" : "POST", body: JSON.stringify(input) },
  );
  return result.data;
}

export async function publishPracticeQuiz(id: string): Promise<void> {
  await requestApi<null>(`/api/practice-quizzes/${encodeURIComponent(id)}/publish`, {
    method: "POST",
  });
}

export async function startPracticeAttempt(quizId: string): Promise<StartPracticeAttempt> {
  return (
    await requestApi<StartPracticeAttempt>(
      `/api/practice-quizzes/${encodeURIComponent(quizId)}/attempts`,
      { method: "POST" },
    )
  ).data;
}

export async function getPracticeAttempt(attemptId: string): Promise<PracticeAttempt> {
  return (
    await requestApi<PracticeAttempt>(
      `/api/practice-quizzes/attempts/${encodeURIComponent(attemptId)}`,
    )
  ).data;
}

export async function submitPracticeAttempt(
  attemptId: string,
  input: PracticeSubmitInput,
): Promise<PracticeAttempt> {
  return (
    await requestApi<PracticeAttempt>(
      `/api/practice-quizzes/attempts/${encodeURIComponent(attemptId)}/submit`,
      { method: "POST", body: JSON.stringify(input) },
    )
  ).data;
}
