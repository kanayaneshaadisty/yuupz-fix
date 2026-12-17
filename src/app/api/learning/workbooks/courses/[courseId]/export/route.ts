import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";
import { LearningWorkbookService } from "@/server/learning-workbooks/learning-workbook-service";
import {
  learningWorkbookFailure,
  workbookAttachmentResponse,
} from "@/server/learning-workbooks/learning-workbook-http";

export async function GET(
  request: Request,
  context: RouteContext<"/api/learning/workbooks/courses/[courseId]/export">,
): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { courseId } = await context.params;
  try {
    const workbook = await (await LearningWorkbookService.connect()).export(actor, courseId);
    return workbookAttachmentResponse("yuupz-learning-export.xlsx", workbook);
  } catch (error) {
    return learningWorkbookFailure(error);
  }
}
