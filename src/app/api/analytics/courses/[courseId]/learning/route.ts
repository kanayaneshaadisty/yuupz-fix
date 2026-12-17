import { AnalyticsService } from "@/server/analytics/analytics-service";
import { analyticsOperationFailure } from "@/server/analytics/analytics-http";
import { successResponse } from "@/server/http/api-response";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> },
): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  try {
    const { courseId } = await params;
    const data = await (await AnalyticsService.connect()).courseLearning(actor, courseId);
    return successResponse(data, "Ringkasan belajar course berhasil dimuat.");
  } catch (error) {
    return analyticsOperationFailure(error);
  }
}
