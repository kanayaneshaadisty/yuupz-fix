import { AnalyticsService } from "@/server/analytics/analytics-service";
import { analyticsOperationFailure } from "@/server/analytics/analytics-http";
import { successResponse } from "@/server/http/api-response";
import { failureResponse } from "@/server/http/api-response";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { buildAnonymousGradeSummaryWorkbook } from "@/features/analytics/lib/build-grade-workbook";
import { workbookAttachmentResponse } from "@/server/http/workbook-response";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const format = new URL(request.url).searchParams.get("format");
  if (format && format !== "xlsx") {
    return failureResponse(
      { code: "FORMAT_INVALID", message: "Format ekspor tidak dikenal." },
      400,
    );
  }
  try {
    const data = await (await AnalyticsService.connect()).dashboard(actor);
    if (format === "xlsx") {
      if (actor.role !== "admin") {
        return failureResponse(
          {
            code: "ANALYTICS_ACCESS_DENIED",
            message: "Ekspor rekap ini hanya tersedia untuk Admin.",
          },
          403,
        );
      }
      const workbook = await buildAnonymousGradeSummaryWorkbook(
        data.grade_summary ?? [],
        "admin",
      );
      return workbookAttachmentResponse("yuupz-rekap-tugas-lintas-kelas.xlsx", workbook);
    }
    return successResponse(data, "Ringkasan berhasil dimuat.");
  } catch (error) {
    return analyticsOperationFailure(error);
  }
}
