import { failureResponse, successResponse } from "@/server/http/api-response";
import { MAX_WORKBOOK_BYTES } from "@/features/learning-workbooks/lib/parse-learning-workbook";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { readSingleFile, requireSameOrigin } from "@/server/http/request";
import { LearningWorkbookService } from "@/server/learning-workbooks/learning-workbook-service";
import { learningWorkbookFailure } from "@/server/learning-workbooks/learning-workbook-http";

export async function POST(
  request: Request,
  context: RouteContext<"/api/learning/workbooks/courses/[courseId]/import">,
): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;

  const file = await readSingleFile(request, MAX_WORKBOOK_BYTES + 1024 * 1024);
  if (file instanceof Response) return file;
  if (!file.name.toLocaleLowerCase("en-US").endsWith(".xlsx")) {
    return failureResponse(
      {
        code: "LEARNING_WORKBOOK_FORMAT_INVALID",
        message: "File harus menggunakan format XLSX.",
      },
      415,
    );
  }
  if (file.size === 0) {
    return failureResponse(
      {
        code: "LEARNING_WORKBOOK_UPLOAD_REQUIRED",
        message: "Pilih workbook XLSX untuk diimpor.",
      },
      400,
    );
  }
  if (file.size > MAX_WORKBOOK_BYTES) {
    return failureResponse(
      { code: "LEARNING_WORKBOOK_TOO_LARGE", message: "Workbook maksimal berukuran 5 MiB." },
      413,
    );
  }

  const { courseId } = await context.params;
  try {
    const result = await (
      await LearningWorkbookService.connect()
    ).import(actor, courseId, Buffer.from(await file.arrayBuffer()));
    return successResponse(result, "Workbook berhasil diimpor sebagai draft.", undefined, 201);
  } catch (error) {
    return learningWorkbookFailure(error);
  }
}
