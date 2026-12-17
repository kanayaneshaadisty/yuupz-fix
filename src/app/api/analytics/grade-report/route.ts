import { AnalyticsService } from "@/server/analytics/analytics-service";
import { analyticsOperationFailure } from "@/server/analytics/analytics-http";
import { successResponse } from "@/server/http/api-response";
import { failureResponse } from "@/server/http/api-response";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import {
  buildAnonymousGradeSummaryWorkbook,
  buildCourseGradeWorkbook,
  buildTeacherDirectoryWorkbook,
} from "@/features/analytics/lib/build-grade-workbook";
import { workbookAttachmentResponse } from "@/server/http/workbook-response";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;

  const params = new URL(request.url).searchParams;
  const courseId = params.has("course_id") ? params.get("course_id")! : undefined;
  const workbookFormat = params.get("format");
  const workbookView = params.get("view");
  if (workbookFormat && workbookFormat !== "xlsx") {
    return failureResponse(
      { code: "FORMAT_INVALID", message: "Format ekspor tidak dikenal." },
      400,
    );
  }

  try {
    const service = await AnalyticsService.connect();
    if (workbookFormat === "xlsx" && workbookView === "teachers") {
      if (actor.role !== "curriculum_coordinator") {
        return failureResponse(
          {
            code: "ANALYTICS_ACCESS_DENIED",
            message: "Ekspor daftar Guru hanya tersedia untuk Kurikulum.",
          },
          403,
        );
      }
      const data = await service.gradeReport(actor);
      if (data.role !== "curriculum_coordinator") {
        return failureResponse(
          { code: "ANALYTICS_ACCESS_DENIED", message: "Ekspor daftar Guru tidak tersedia." },
          403,
        );
      }
      const workbook = await buildTeacherDirectoryWorkbook(data.teachers);
      return workbookAttachmentResponse("yuupz-daftar-guru.xlsx", workbook);
    }
    if (workbookFormat === "xlsx" && workbookView) {
      return failureResponse(
        { code: "GRADE_REPORT_VIEW_INVALID", message: "Jenis rekap tidak dikenal." },
        400,
      );
    }

    const data = await service.gradeReport(actor, courseId);
    if (workbookFormat === "xlsx") {
      if (data.role === "headmaster") {
        const workbook = await buildAnonymousGradeSummaryWorkbook(
          data.grade_summary,
          "headmaster",
        );
        return workbookAttachmentResponse("yuupz-ringkasan-nilai-tugas.xlsx", workbook);
      }
      if (!courseId) {
        return failureResponse(
          { code: "COURSE_REQUIRED", message: "Pilih course sebelum mengekspor rekap nilai." },
          400,
        );
      }
      if (!data.selected_course) {
        return failureResponse(
          { code: "COURSE_REPORT_NOT_FOUND", message: "Rekap course tidak tersedia." },
          404,
        );
      }
      const workbook = await buildCourseGradeWorkbook(data.selected_course, data.role);
      return workbookAttachmentResponse("yuupz-rekap-nilai-course.xlsx", workbook);
    }
    return successResponse(data, "Rekap nilai berhasil dimuat.");
  } catch (error) {
    return analyticsOperationFailure(error);
  }
}
