import { examListQuerySchema, examWriteSchema } from "@/features/exams/schemas/exam-schemas";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { examOperationFailure, examValidationFailure } from "@/server/exams/exam-http";
import { OnlineExamService } from "@/server/exams/exam-service";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const query = examListQuerySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!query.success) {
    return examValidationFailure(query.error.issues[0]?.message ?? "Filter ujian tidak valid.");
  }
  try {
    const { rows, total } = await (await OnlineExamService.connect()).list(actor, query.data);
    return successResponse(rows, "Ujian online berhasil dimuat.", {
      page: query.data.page,
      per_page: query.data.per_page,
      total,
      total_pages: Math.ceil(total / query.data.per_page),
    });
  } catch (error) {
    return examOperationFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = examWriteSchema.safeParse(body);
  if (!input.success) {
    return examValidationFailure(input.error.issues[0]?.message ?? "Data ujian tidak valid.");
  }
  try {
    const exam = await (await OnlineExamService.connect()).create(actor, input.data);
    return successResponse(exam, "Draft ujian online berhasil dibuat.", undefined, 201);
  } catch (error) {
    return examOperationFailure(error);
  }
}
