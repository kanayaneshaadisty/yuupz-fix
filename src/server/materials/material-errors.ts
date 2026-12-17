export class MaterialServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "MaterialServiceError";
    this.status = status;
    this.code = code;
  }
}

export class MaterialNotFoundError extends Error {
  constructor() {
    super("material not found");
    this.name = "MaterialNotFoundError";
  }
}

export class MaterialLockedError extends Error {
  constructor() {
    super("material is already published");
    this.name = "MaterialLockedError";
  }
}

export class MaterialAttachmentNotFoundError extends Error {
  constructor() {
    super("material attachment not found");
    this.name = "MaterialAttachmentNotFoundError";
  }
}

export class MaterialAttachmentLimitError extends Error {
  constructor() {
    super("material attachment limit reached");
    this.name = "MaterialAttachmentLimitError";
  }
}

export class MaterialAttachmentInUseError extends Error {
  constructor() {
    super("material attachment is referenced by content");
    this.name = "MaterialAttachmentInUseError";
  }
}

export class MaterialImageReferenceInvalidError extends Error {
  constructor() {
    super("material image reference is invalid");
    this.name = "MaterialImageReferenceInvalidError";
  }
}
