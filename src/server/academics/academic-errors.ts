export class AcademicServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "AcademicServiceError";
    this.status = status;
    this.code = code;
  }
}

export function academicNotFound(message: string): AcademicServiceError {
  return new AcademicServiceError(404, "ACADEMIC_NOT_FOUND", message);
}

export function academicConflict(message: string): AcademicServiceError {
  return new AcademicServiceError(409, "ACADEMIC_CONFLICT", message);
}

export function academicReferenceInvalid(): AcademicServiceError {
  return new AcademicServiceError(
    422,
    "ACADEMIC_REFERENCE_INVALID",
    "Relasi akademik tidak valid.",
  );
}
