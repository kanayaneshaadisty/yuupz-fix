export class AssignmentServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "AssignmentServiceError";
  }
}

export class AssignmentNotFoundError extends Error {
  constructor() {
    super("Assignment or submission was not found.");
    this.name = "AssignmentNotFoundError";
  }
}

export class AssignmentLockedError extends Error {
  constructor() {
    super("Published assignments cannot be changed.");
    this.name = "AssignmentLockedError";
  }
}

export class SubmissionConflictError extends Error {
  constructor() {
    super("Submission already exists and cannot be replaced.");
    this.name = "SubmissionConflictError";
  }
}

export class SubmissionStateError extends Error {
  constructor() {
    super("Submission state does not allow this action.");
    this.name = "SubmissionStateError";
  }
}
