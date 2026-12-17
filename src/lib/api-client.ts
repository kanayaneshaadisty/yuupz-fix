import type { ApiResponse, ApiSuccess } from "@/types/api";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export async function requestApi<T>(path: string, init?: RequestInit): Promise<ApiSuccess<T>> {
  let response: Response;
  try {
    const headers = new Headers(init?.headers);
    const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
    headers.set("Accept", "application/json");
    if (init?.body !== undefined && !isFormData && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers,
    });
  } catch {
    throw new ApiClientError(0, "NETWORK_ERROR", "Koneksi terputus. Coba lagi sebentar.");
  }

  const result = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (!response.ok || !result?.success) {
    throw new ApiClientError(
      response.status,
      result && !result.success ? result.code : "REQUEST_FAILED",
      result?.message ?? "Permintaan belum dapat diproses.",
    );
  }

  return result;
}

export async function requestBlobApi(path: string, init?: RequestInit): Promise<Blob> {
  let response: Response;
  try {
    const headers = new Headers(init?.headers);
    headers.set("Accept", "*/*");
    response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers,
    });
  } catch {
    throw new ApiClientError(0, "NETWORK_ERROR", "Koneksi terputus. Coba lagi sebentar.");
  }

  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as ApiResponse<unknown> | null;
    throw new ApiClientError(
      response.status,
      result && !result.success ? result.code : "REQUEST_FAILED",
      result?.message ?? "Lampiran belum dapat dibuka.",
    );
  }

  return response.blob();
}
