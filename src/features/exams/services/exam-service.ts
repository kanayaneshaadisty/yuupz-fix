import { requestApi } from "@/lib/api-client";
import type { ExamListQuery, ExamWriteInput } from "@/features/exams/schemas/exam-schemas";
import type {
  OnlineExam,
  OnlineExamAttempt,
  OnlineExamAttemptRow,
  OnlineExamPage,
} from "@/features/exams/types/exam";
import type { PracticeSubmitInput } from "@/features/practice/services/practice-service";

export type ExamFilters = Pick<ExamListQuery, "course_id" | "page" | "per_page">;

function query(filters: ExamFilters): string {
  const params = new URLSearchParams({
    page: String(filters.page),
    per_page: String(filters.per_page),
  });
  if (filters.course_id) params.set("course_id", filters.course_id);
  return params.toString();
}

export async function listOnlineExams(filters: ExamFilters): Promise<OnlineExamPage> {
  const response = await requestApi<OnlineExam[]>(`/api/online-exams?${query(filters)}`);
  const meta = response.meta ?? {};
  return {
    data: response.data,
    meta: {
      page: Number(meta.page ?? filters.page),
      per_page: Number(meta.per_page ?? filters.per_page),
      total: Number(meta.total ?? 0),
      total_pages: Number(meta.total_pages ?? 1),
    },
  };
}

export async function getOnlineExam(id: string): Promise<OnlineExam> {
  return (await requestApi<OnlineExam>(`/api/online-exams/${encodeURIComponent(id)}`)).data;
}

export async function saveOnlineExam(
  id: string | undefined,
  input: ExamWriteInput,
): Promise<OnlineExam> {
  const response = await requestApi<OnlineExam>(
    id ? `/api/online-exams/${encodeURIComponent(id)}` : "/api/online-exams",
    { method: id ? "PATCH" : "POST", body: JSON.stringify(input) },
  );
  return response.data;
}

export async function publishOnlineExam(id: string): Promise<void> {
  await requestApi<null>(`/api/online-exams/${encodeURIComponent(id)}/publish`, {
    method: "POST",
  });
}

export async function publishOnlineExamResults(id: string): Promise<void> {
  await requestApi<null>(`/api/online-exams/${encodeURIComponent(id)}/results/publish`, {
    method: "POST",
  });
}

export async function listOnlineExamAttempts(id: string): Promise<OnlineExamAttemptRow[]> {
  return (
    await requestApi<OnlineExamAttemptRow[]>(
      `/api/online-exams/${encodeURIComponent(id)}/attempts`,
    )
  ).data;
}

export async function startOnlineExam(id: string): Promise<OnlineExamAttempt> {
  return (
    await requestApi<OnlineExamAttempt>(
      `/api/online-exams/${encodeURIComponent(id)}/attempts`,
      { method: "POST" },
    )
  ).data;
}

export async function getOnlineExamAttempt(id: string): Promise<OnlineExamAttempt> {
  return (
    await requestApi<OnlineExamAttempt>(`/api/online-exams/attempts/${encodeURIComponent(id)}`)
  ).data;
}

export async function submitOnlineExamAttempt(
  id: string,
  input: PracticeSubmitInput,
): Promise<OnlineExamAttempt> {
  return (
    await requestApi<OnlineExamAttempt>(
      `/api/online-exams/attempts/${encodeURIComponent(id)}/submit`,
      { method: "POST", body: JSON.stringify(input) },
    )
  ).data;
}
