import { LearningWorkbookService } from "@/server/learning-workbooks/learning-workbook-service";
import {
  learningWorkbookFailure,
  workbookAttachmentResponse,
} from "@/server/learning-workbooks/learning-workbook-http";
import { isAcademicResponse, requireAcademicActor } from "@/server/academics/academic-http";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  try {
    const workbook = await (await LearningWorkbookService.connect()).template(actor);
    return workbookAttachmentResponse("yuupz-learning-template.xlsx", workbook);
  } catch (error) {
    return learningWorkbookFailure(error);
  }
}
