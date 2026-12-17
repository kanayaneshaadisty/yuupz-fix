export type AnnouncementStatus = "draft" | "published" | "archived";
export type AnnouncementPriority = "normal" | "important";

export type AnnouncementRecord = {
  id: string;
  course_id: string;
  course_name?: string;
  author_id?: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  status: AnnouncementStatus;
  scheduled_at: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AnnouncementPage = {
  data: AnnouncementRecord[];
  meta: { page: number; per_page: number; total: number; total_pages: number };
};

export type LearningCalendarEvent = {
  id: string;
  kind: "assignment_due" | "announcement";
  title: string;
  course_name: string;
  starts_at: string;
  href: string;
};
