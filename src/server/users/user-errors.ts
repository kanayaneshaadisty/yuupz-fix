export class UserServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "UserServiceError";
  }
}

export function duplicateIdentifierError(): UserServiceError {
  return new UserServiceError(409, "IDENTIFIER_EXISTS", "Identifier sudah digunakan.");
}
