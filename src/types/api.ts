export type ApiSuccess<T> = {
  success: true;
  message: string;
  data: T;
  meta?: Record<string, unknown>;
};

export type ApiFailure = {
  success: false;
  message: string;
  code: string;
};

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
