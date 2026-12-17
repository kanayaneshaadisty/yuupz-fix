import {
  practiceListQuerySchema,
  practiceWriteSchema,
} from "@/features/practice/schemas/practice-schemas";
import {
  practiceOperationFailure,
  practiceValidationFailure,
} from "@/server/practice/practice-http";
import { PracticeService } from "@/server/practice/practice-service";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { successResponse } from "@/server/http/api-response";
import { isResponse, readJson, requireSameOrigin } from "@/server/http/request";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const url = new URL(request.url);
  const query = practiceListQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!query.success)
    return practiceValidationFailure(
      query.error.issues[0]?.message ?? "Filter kuis tidak valid.",
    );
  try {
    const { rows, total } = await (await PracticeService.connect()).list(actor, query.data);
    return successResponse(rows, "Kuis latihan berhasil dimuat.", {
      page: query.data.page,
      per_page: query.data.per_page,
      total,
      total_pages: Math.ceil(total / query.data.per_page),
    });
  } catch (error) {
    return practiceOperationFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const body = await readJson(request);
  if (isResponse(body)) return body;
  const input = practiceWriteSchema.safeParse(body);
  if (!input.success)
    return practiceValidationFailure(
      input.error.issues[0]?.message ?? "Data kuis tidak valid.",
    );
  try {
    const quiz = await (await PracticeService.connect()).create(actor, input.data);
    return successResponse(quiz, "Draft kuis latihan berhasil dibuat.", undefined, 201);
  } catch (error) {
    return practiceOperationFailure(error);
  }
}
