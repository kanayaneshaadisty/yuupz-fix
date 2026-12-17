import {
  announcementListQuerySchema,
  announcementWriteSchema,
} from "@/features/learning/schemas/learning-schemas";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";
import { successResponse } from "@/server/http/api-response";
import {
  learningOperationFailure,
  learningValidationFailure,
} from "@/server/learning/learning-http";
import { LearningService } from "@/server/learning/learning-service";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const url = new URL(request.url);
  const query = announcementListQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!query.success)
    return learningValidationFailure(
      query.error.issues[0]?.message ?? "Filter pengumuman tidak valid.",
    );
  try {
    const { rows, total } = await (
      await LearningService.connect()
    ).listAnnouncements(actor, query.data);
    return successResponse(rows, "Pengumuman berhasil dimuat.", {
      page: query.data.page,
      per_page: query.data.per_page,
      total,
      total_pages: Math.ceil(total / query.data.per_page),
    });
  } catch (error) {
    return learningOperationFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = announcementWriteSchema.safeParse(body);
  if (!input.success)
    return learningValidationFailure(
      input.error.issues[0]?.message ?? "Data pengumuman tidak valid.",
    );
  try {
    const announcement = await (
      await LearningService.connect()
    ).createAnnouncement(actor, input.data);
    return successResponse(announcement, "Draft pengumuman berhasil dibuat.", undefined, 201);
  } catch (error) {
    return learningOperationFailure(error);
  }
}
