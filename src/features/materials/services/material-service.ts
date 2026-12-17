import { requestApi, requestBlobApi } from "@/lib/api-client";
import type {
  MaterialAttachment,
  MaterialListResult,
  MaterialRecord,
} from "@/features/materials/types/material";
import type { MaterialContentDocument } from "@/features/materials/types/material-content";

export type MaterialFilters = {
  courseId?: string;
  search: string;
  status?: "draft" | "published";
  page: number;
  per_page: number;
};

export type WriteMaterialInput = {
  course_id: string;
  title: string;
  description: string;
  content: string;
  content_json?: MaterialContentDocument;
  estimated_minutes?: number;
  position: number;
};

export async function listMaterials(filters: MaterialFilters): Promise<MaterialListResult> {
  const query = new URLSearchParams({
    page: String(filters.page),
    per_page: String(filters.per_page),
    search: filters.search,
  });
  if (filters.courseId) query.set("course_id", filters.courseId);
  if (filters.status) query.set("status", filters.status);
  const result = await requestApi<MaterialRecord[]>(`/api/materials?${query.toString()}`);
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

export async function createMaterial(input: WriteMaterialInput): Promise<MaterialRecord> {
  const result = await requestApi<MaterialRecord>("/api/materials", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function updateMaterial(
  id: string,
  input: WriteMaterialInput,
): Promise<MaterialRecord> {
  const result = await requestApi<MaterialRecord>(`/api/materials/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function uploadMaterialAttachment(
  materialId: string,
  file: File,
): Promise<MaterialAttachment> {
  const formData = new FormData();
  formData.set("file", file, file.name);
  const result = await requestApi<MaterialAttachment>(
    `/api/materials/${encodeURIComponent(materialId)}/attachments`,
    { method: "POST", body: formData },
  );
  return result.data;
}

export async function downloadMaterialAttachment(
  materialId: string,
  attachmentId: string,
): Promise<Blob> {
  return requestBlobApi(
    `/api/materials/${encodeURIComponent(materialId)}/attachments/${encodeURIComponent(attachmentId)}`,
  );
}

export async function deleteMaterialAttachment(
  materialId: string,
  attachmentId: string,
): Promise<void> {
  await requestApi<null>(
    `/api/materials/${encodeURIComponent(materialId)}/attachments/${encodeURIComponent(attachmentId)}`,
    { method: "DELETE" },
  );
}

export async function publishMaterial(id: string): Promise<void> {
  await requestApi<null>(`/api/materials/${encodeURIComponent(id)}/publish`, {
    method: "POST",
  });
}

export async function completeMaterial(id: string): Promise<void> {
  await requestApi<null>(`/api/materials/${encodeURIComponent(id)}/complete`, {
    method: "POST",
  });
}
