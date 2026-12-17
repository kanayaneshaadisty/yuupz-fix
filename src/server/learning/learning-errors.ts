export class LearningServiceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "LearningServiceError";
  }
}

export class AnnouncementNotFoundError extends LearningServiceError {
  constructor() {
    super(404, "ANNOUNCEMENT_NOT_FOUND", "Pengumuman tidak ditemukan.");
  }
}

export class AnnouncementLockedError extends LearningServiceError {
  constructor() {
    super(
      409,
      "ANNOUNCEMENT_LOCKED",
      "Pengumuman yang sudah dipublikasikan tidak dapat diubah.",
    );
  }
}
