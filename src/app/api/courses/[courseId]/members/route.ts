import { successResponse } from "@/server/http/api-response";
import {
  academicOperationFailure,
  isAcademicResponse,
  requireAcademicActor,
} from "@/server/academics/academic-http";
import { AcademicService } from "@/server/academics/academic-service";

type CourseRouteContext = { params: Promise<{ courseId: string }> };

export async function GET(request: Request, context: CourseRouteContext): Promise<Response> {
  const actor = await requireAcademicActor(request);
  if (isAcademicResponse(actor)) return actor;
  const { courseId } = await context.params;

  try {
    const members = await (await AcademicService.connect()).courseMembers(actor, courseId);
    return successResponse(members, "Anggota course berhasil dimuat.");
  } catch (error) {
    return academicOperationFailure(error);
  }
}
