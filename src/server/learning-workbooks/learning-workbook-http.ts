import { failureResponse } from "@/server/http/api-response";
import { LearningWorkbookServiceError } from "@/server/learning-workbooks/learning-workbook-service";

export { workbookAttachmentResponse } from "@/server/http/workbook-response";

export function learningWorkbookFailure(error: unknown): Response {
  if (error instanceof LearningWorkbookServiceError) {
    return failureResponse({ code: error.code, message: error.message }, error.status);
  }
  return failureResponse(
    {
      code: "LEARNING_WORKBOOK_OPERATION_FAILED",
      message: "Workbook pembelajaran belum dapat diproses.",
    },
    500,
  );
}
