import { requestApi } from "@/lib/api-client";
import type {
  AnnouncementPage,
  AnnouncementRecord,
  LearningCalendarEvent,
} from "@/features/learning/types/learning";

export type AnnouncementFilters = { courseId?: string; page: number; per_page: number };
export type AnnouncementWriteInput = {
  course_id: string;
  title: string;
  body: string;
  priority: "normal" | "important";
  scheduled_at: string | null;
};

function announcementQuery(filters: AnnouncementFilters): string {
  const params = new URLSearchParams({
    page: String(filters.page),
    per_page: String(filters.per_page),
  });
  if (filters.courseId) params.set("course_id", filters.courseId);
  return params.toString();
}

export async function listAnnouncements(
  filters: AnnouncementFilters,
): Promise<AnnouncementPage> {
  const result = await requestApi<AnnouncementRecord[]>(
    `/api/learning/announcements?${announcementQuery(filters)}`,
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

export async function saveAnnouncement(
  id: string | undefined,
  input: AnnouncementWriteInput,
): Promise<AnnouncementRecord> {
  const result = await requestApi<AnnouncementRecord>(
    id
      ? `/api/learning/announcements/${encodeURIComponent(id)}`
      : "/api/learning/announcements",
    { method: id ? "PUT" : "POST", body: JSON.stringify(input) },
  );
  return result.data;
}

export async function publishAnnouncement(id: string): Promise<void> {
  await requestApi<null>(`/api/learning/announcements/${encodeURIComponent(id)}/publish`, {
    method: "POST",
  });
}

export async function listLearningCalendar(
  from: string,
  to: string,
): Promise<LearningCalendarEvent[]> {
  const params = new URLSearchParams({ from, to });
  return (await requestApi<LearningCalendarEvent[]>(`/api/learning/calendar?${params}`)).data;
}
