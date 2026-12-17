import { requestApi } from "@/lib/api-client";
import type {
  AssignmentPage,
  AssignmentRecord,
  RubricCriterion,
  RubricScore,
  SubmissionPage,
} from "@/features/assignments/types/assignment";

export type AssignmentFilters = {
  courseId?: string;
  search: string;
  status?: "draft" | "published" | "closed";
  page: number;
  per_page: number;
};

export type WriteAssignmentInput = {
  course_id: string;
  title: string;
  instructions: string;
  due_at: string;
  max_score: number;
  rubric: RubricCriterion[];
};

export type SubmissionInput = {
  content: string;
  attachment_url: string;
  file?: File | null;
};
export type GradeInput = { score: number; feedback: string; rubric_scores?: RubricScore[] };
export type ReturnInput = { feedback: string };
export type SubmissionFilters = {
  search: string;
  submission_id?: string;
  page: number;
  per_page: number;
};

function buildQuery(filters: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

export async function listAssignments(filters: AssignmentFilters): Promise<AssignmentPage> {
  const result = await requestApi<AssignmentRecord[]>(
    `/api/assignments?${buildQuery({
      course_id: filters.courseId,
      search: filters.search,
      status: filters.status,
      page: filters.page,
      per_page: filters.per_page,
    })}`,
  );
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

export async function createAssignment(input: WriteAssignmentInput): Promise<AssignmentRecord> {
  const result = await requestApi<AssignmentRecord>("/api/assignments", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function updateAssignment(
  id: string,
  input: WriteAssignmentInput,
): Promise<AssignmentRecord> {
  const result = await requestApi<AssignmentRecord>(
    `/api/assignments/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
  return result.data;
}

export async function publishAssignment(id: string): Promise<void> {
  await requestApi<null>(`/api/assignments/${encodeURIComponent(id)}/publish`, {
    method: "POST",
  });
}

export async function submitAssignment(id: string, input: SubmissionInput): Promise<void> {
  if (input.file) {
    const formData = new FormData();
    formData.set("content", input.content);
    formData.set("attachment_url", input.attachment_url);
    formData.set("file", input.file);
    await requestApi<null>(`/api/assignments/${encodeURIComponent(id)}/submit`, {
      method: "POST",
      body: formData,
    });
    return;
  }

  await requestApi<null>(`/api/assignments/${encodeURIComponent(id)}/submit`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function listSubmissions(
  id: string,
  filters: SubmissionFilters,
): Promise<SubmissionPage> {
  const result = await requestApi<SubmissionPage["data"]>(
    `/api/assignments/${encodeURIComponent(id)}/submissions?${buildQuery(filters)}`,
  );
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

export async function gradeSubmission(id: string, input: GradeInput): Promise<void> {
  await requestApi<null>(`/api/assignments/submissions/${encodeURIComponent(id)}/grade`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function returnSubmission(id: string, input: ReturnInput): Promise<void> {
  await requestApi<null>(`/api/assignments/submissions/${encodeURIComponent(id)}/return`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}
