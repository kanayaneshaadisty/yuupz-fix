import { MAX_WORKBOOK_BYTES } from "@/features/learning-workbooks/lib/parse-learning-workbook";
import {
  buildUserDirectoryWorkbook,
  buildUserImportTemplate,
} from "@/features/users/lib/build-user-workbook";
import { parseUserWorkbook } from "@/features/users/lib/parse-user-workbook";
import {
  createUserSchema,
  userListQuerySchema,
  userWorkbookQuerySchema,
} from "@/features/users/schemas/user-schemas";
import { workbookAttachmentResponse } from "@/server/http/workbook-response";
import { isResponse, readSingleFile } from "@/server/http/request";
import { successResponse } from "@/server/http/api-response";
import {
  readJson,
  requireSameOrigin,
  requireUserManagementActor,
  userOperationFailure,
  userWorkbookFailure,
  validationFailure,
} from "@/server/users/user-http";
import { assertUserDirectoryAccess } from "@/server/users/user-permissions";
import { UserService } from "@/server/users/user-service";

export async function GET(request: Request): Promise<Response> {
  const actor = await requireUserManagementActor(request);
  if (isResponse(actor)) return actor;

  const searchParams = new URL(request.url).searchParams;
  const workbookAction = searchParams.get("workbook");
  if (workbookAction === "template") {
    try {
      assertUserDirectoryAccess(actor.role);
      return workbookAttachmentResponse(
        "yuupz-template-pengguna.xlsx",
        await buildUserImportTemplate(),
      );
    } catch (error) {
      return userOperationFailure(error);
    }
  }
  if (workbookAction === "export") {
    const exportQuery = userWorkbookQuerySchema.safeParse({
      search: searchParams.get("search") ?? "",
      role: searchParams.get("role") ?? "",
    });
    if (!exportQuery.success) {
      return validationFailure(
        exportQuery.error.issues[0]?.message ?? "Filter ekspor tidak valid.",
      );
    }
    try {
      const users = await (await UserService.connect()).exportList(actor, exportQuery.data);
      const rows = users.map((user) => ({
        identifier: user.username,
        full_name: user.name,
        role: user.role,
        status: user.status,
        created_at: user.createdAt,
      }));
      const workbook = await buildUserDirectoryWorkbook(rows);
      return workbookAttachmentResponse("yuupz-daftar-pengguna.xlsx", workbook);
    } catch (error) {
      return userOperationFailure(error);
    }
  }
  if (workbookAction) return validationFailure("Jenis workbook pengguna tidak dikenal.");

  const query = userListQuerySchema.safeParse({
    page: searchParams.get("page") ?? undefined,
    per_page: searchParams.get("per_page") ?? undefined,
    search: searchParams.get("search") ?? "",
    role: searchParams.get("role") ?? "",
  });
  if (!query.success)
    return validationFailure(query.error.issues[0]?.message ?? "Filter tidak valid.");

  try {
    const service = await UserService.connect();
    const result = await service.list(actor, query.data);
    return successResponse(result.users, "Pengguna berhasil dimuat.", {
      page: query.data.page,
      per_page: query.data.per_page,
      total: result.total,
      total_pages: Math.ceil(result.total / query.data.per_page),
    });
  } catch (error) {
    return userOperationFailure(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  const originFailure = requireSameOrigin(request);
  if (originFailure) return originFailure;
  const actor = await requireUserManagementActor(request);
  if (isResponse(actor)) return actor;

  if (/^multipart\/form-data\s*;/i.test(request.headers.get("content-type") ?? "")) {
    const file = await readSingleFile(request, MAX_WORKBOOK_BYTES + 1024 * 1024);
    if (isResponse(file)) return file;
    if (!file.name.toLocaleLowerCase("en-US").endsWith(".xlsx")) {
      return validationFailure("Pilih file template dengan format .xlsx.");
    }
    if (file.size > MAX_WORKBOOK_BYTES) {
      return validationFailure("Workbook pengguna maksimal berukuran 5 MiB.");
    }
    try {
      const rows = await parseUserWorkbook(Buffer.from(await file.arrayBuffer()));
      const result = await (await UserService.connect()).importMany(actor, rows);
      return successResponse(result, "Akun dari workbook berhasil dibuat.", undefined, 201);
    } catch (error) {
      return userWorkbookFailure(error);
    }
  }

  const body = await readJson(request);
  if (body instanceof Response) return body;
  const input = createUserSchema.safeParse(body);
  if (!input.success)
    return validationFailure(input.error.issues[0]?.message ?? "Data akun tidak valid.");

  try {
    const service = await UserService.connect();
    const user = await service.create(actor, input.data);
    return successResponse(user, "Pengguna berhasil dibuat.", undefined, 201);
  } catch (error) {
    return userOperationFailure(error);
  }
}
