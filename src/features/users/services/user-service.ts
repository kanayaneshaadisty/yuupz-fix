import type { Role } from "@/domain/identity/roles";
import type { UserRecord, UserStatus } from "@/features/users/types/user";
import { requestApi, ApiClientError } from "@/lib/api-client";

export { ApiClientError as UserApiError };

export type UserListFilters = {
  page: number;
  per_page: number;
  search: string;
  role: string;
};

export type UserDirectoryResult = {
  data: UserRecord[];
  meta: { page: number; per_page: number; total: number; total_pages: number };
};

export type CreateManagedUserInput = {
  identifier: string;
  full_name: string;
  role: Exclude<Role, "admin">;
  temporary_password: string;
};

export type UpdateManagedUserInput = Partial<{
  identifier: string;
  full_name: string;
  status: UserStatus;
}>;

export async function listUsers(filters: UserListFilters): Promise<UserDirectoryResult> {
  const query = new URLSearchParams({
    page: String(filters.page),
    per_page: String(filters.per_page),
    search: filters.search,
    ...(filters.role ? { role: filters.role } : {}),
  });
  const result = await requestApi<UserRecord[]>(`/api/users?${query.toString()}`);
  const meta = result.meta ?? {};
  return {
    data: result.data,
    meta: {
      page: Number(meta.page ?? filters.page),
      per_page: Number(meta.per_page ?? filters.per_page),
      total: Number(meta.total ?? 0),
      total_pages: Number(meta.total_pages ?? 1),
    },
  };
}

export async function createUser(input: CreateManagedUserInput): Promise<UserRecord> {
  const result = await requestApi<UserRecord>("/api/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function updateUser(
  id: string,
  input: UpdateManagedUserInput,
): Promise<UserRecord> {
  const result = await requestApi<UserRecord>(`/api/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function resetUserCredential(
  id: string,
  temporaryPassword: string,
): Promise<void> {
  await requestApi<null>(`/api/users/${encodeURIComponent(id)}/reset-credential`, {
    method: "POST",
    body: JSON.stringify({ temporary_password: temporaryPassword }),
  });
}
