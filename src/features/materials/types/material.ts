import type { MaterialContentDocument } from "@/features/materials/types/material-content";

export type MaterialStatus = "draft" | "published";

export type MaterialAttachment = {
  id: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
};

export type MaterialRecord = {
  id: string;
  course_id: string;
  course_name: string;
  author_id: string;
  title: string;
  description: string;
  content: string;
  content_json?: MaterialContentDocument;
  estimated_minutes?: number;
  position: number;
  status: MaterialStatus;
  published_at: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
  attachments: MaterialAttachment[];
};

export type MaterialListResult = {
  data: MaterialRecord[];
  meta: { page: number; per_page: number; total: number; total_pages: number };
};
