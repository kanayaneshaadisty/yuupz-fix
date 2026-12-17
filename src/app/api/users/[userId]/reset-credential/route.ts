import { resetUserCredentialSchema } from "@/features/users/schemas/user-schemas";
import { successResponse } from "@/server/http/api-response";
import {
  isResponse,
  readJson,
  requireSameOrigin,
  requireUserManagementActor,
  userOperationFailure,
  validationFailure,
} from "@/server/users/user-http";
import { UserService } from "@/server/users/user-service";

type UserRouteContext = { params: Promise<{ userId: string }> };

export async function POST(request: Request, context: UserRouteContext): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireUserManagementActor(request);
  if (isResponse(actor)) return actor;
  const { userId } = await context.params;

  const body = await readJson(request);
  if (body instanceof Response) return body;
  const input = resetUserCredentialSchema.safeParse(body);
  if (!input.success)
    return validationFailure(input.error.issues[0]?.message ?? "Password tidak valid.");

  try {
    const service = await UserService.connect();
    await service.resetCredential(actor, userId, input.data);
    return successResponse(null, "Credential berhasil direset.");
  } catch (error) {
    return userOperationFailure(error);
  }
}
