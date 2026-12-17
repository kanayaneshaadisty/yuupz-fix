import type { ApiFailure, ApiSuccess } from "@/types/api";

export function successResponse<T>(
  data: T,
  message: string,
  meta?: Record<string, unknown>,
  status = 200,
): Response {
  const body: ApiSuccess<T> = { success: true, message, data, ...(meta ? { meta } : {}) };

  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function failureResponse(
  failure: Omit<ApiFailure, "success">,
  status: number,
): Response {
  const body: ApiFailure = { success: false, ...failure };

  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
