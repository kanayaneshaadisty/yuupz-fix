export class PracticeServiceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "PracticeServiceError";
  }
}

export class PracticeNotFoundError extends PracticeServiceError {
  constructor() {
    super(404, "PRACTICE_QUIZ_NOT_FOUND", "Kuis latihan tidak ditemukan.");
  }
}

export class PracticeLockedError extends PracticeServiceError {
  constructor() {
    super(409, "PRACTICE_QUIZ_LOCKED", "Kuis yang sudah dipublikasikan tidak dapat diubah.");
  }
}

export class PracticeAttemptsLimitError extends PracticeServiceError {
  constructor() {
    super(409, "PRACTICE_ATTEMPTS_LIMIT", "Kesempatan mengerjakan kuis sudah habis.");
  }
}

export class PracticeAttemptNotFoundError extends PracticeServiceError {
  constructor() {
    super(404, "PRACTICE_ATTEMPT_NOT_FOUND", "Attempt kuis tidak ditemukan.");
  }
}

export class PracticeAttemptClosedError extends PracticeServiceError {
  constructor() {
    super(409, "PRACTICE_ATTEMPT_CLOSED", "Attempt kuis sudah dikumpulkan.");
  }
}

export class PracticeAttemptExpiredError extends PracticeServiceError {
  constructor() {
    super(409, "ONLINE_EXAM_EXPIRED", "Batas waktu ujian sudah berakhir.");
  }
}

export class PracticeAnswerInvalidError extends PracticeServiceError {
  constructor() {
    super(422, "PRACTICE_ANSWER_INVALID", "Pilihan jawaban tidak sesuai dengan pertanyaan.");
  }
}

export class PracticeMaterialInvalidError extends PracticeServiceError {
  constructor() {
    super(
      422,
      "PRACTICE_MATERIAL_INVALID",
      "Materi yang dipilih tidak tersedia di course ini.",
    );
  }
}
