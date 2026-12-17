import "server-only";

import { ObjectId } from "mongodb";

import type {
  PracticeListQuery,
  PracticeSubmitInput,
  PracticeWriteInput,
} from "@/features/practice/schemas/practice-schemas";
import type {
  PracticeAttempt,
  PracticeQuiz,
  StartPracticeAttempt,
} from "@/features/practice/types/practice";
import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";
import {
  PracticeAnswerInvalidError,
  PracticeAttemptsLimitError,
  PracticeAttemptClosedError,
  PracticeAttemptNotFoundError,
  PracticeLockedError,
  PracticeMaterialInvalidError,
  PracticeNotFoundError,
  PracticeServiceError,
} from "@/server/practice/practice-errors";
import {
  PracticeAttemptRepository,
  type PracticeAttemptDocument,
  toPracticeAttempt,
  toQuestionView,
} from "@/server/practice/practice-attempt-repository";
import {
  PracticeRepository,
  type PracticeQuizDocument,
} from "@/server/practice/practice-repository";

const TEACHING_ROLES = new Set(["teacher"]);
const PRACTICE_ROLES = new Set(["teacher", "student"]);

export class PracticeService {
  constructor(
    private readonly quizzes: PracticeRepository,
    private readonly attempts: PracticeAttemptRepository,
  ) {}

  static async connect(): Promise<PracticeService> {
    const database = await getMongoDatabase();
    return new PracticeService(
      new PracticeRepository(database),
      new PracticeAttemptRepository(database),
    );
  }

  async list(
    actor: Actor,
    query: PracticeListQuery,
  ): Promise<{ rows: PracticeQuiz[]; total: number }> {
    this.requirePracticeRole(actor);
    if (query.course_id) {
      const courseId = toObjectId(query.course_id);
      if (actor.role === "student") await this.requireCourseStudent(actor, courseId);
      else await this.requireCourseManager(actor, courseId);
    }
    return this.quizzes.list(query, actor);
  }

  async get(actor: Actor, quizIdValue: string): Promise<PracticeQuiz> {
    const quizId = toObjectId(quizIdValue);
    const record = await this.quizzes.find(quizId);
    if (!record || record.kind === "exam") throw new PracticeNotFoundError();
    const quiz = await this.quizzes.findWithQuestions(quizId);
    if (!quiz) throw new PracticeNotFoundError();
    if (actor.role === "student") {
      if (quiz.status !== "published") throw new PracticeNotFoundError();
      await this.requireCourseStudent(actor, new ObjectId(quiz.course_id));
      return {
        ...quiz,
        questions: quiz.questions.map((question) => toQuestionView(question, false)),
      };
    }
    if (!TEACHING_ROLES.has(actor.role)) throw denied("PRACTICE_QUIZ_READ_DENIED");
    await this.requireCourseManager(actor, new ObjectId(quiz.course_id));
    return quiz;
  }

  async create(actor: Actor, input: PracticeWriteInput): Promise<PracticeQuiz> {
    this.requireTeachingRole(actor);
    const courseId = toObjectId(input.course_id);
    if (!(await this.quizzes.courseExists(courseId))) throw referenceInvalid();
    await this.requireCourseManager(actor, courseId);
    await this.requireMaterial(input, courseId);
    const now = new Date();
    const quiz: PracticeQuizDocument = {
      _id: new ObjectId(),
      courseId,
      materialId: input.material_id ? toObjectId(input.material_id) : null,
      authorId: toObjectId(actor.id),
      title: input.title.trim(),
      instructions: input.instructions.trim(),
      position: input.position,
      maxAttempts: input.max_attempts,
      status: "draft",
      publishedAt: null,
      kind: "practice",
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.quizzes.ensureIndexes();
      await this.quizzes.create(quiz, input.questions, actor);
      return this.get(actor, quiz._id.toHexString());
    } catch (error) {
      throw mapPracticeError(error);
    }
  }

  async update(
    actor: Actor,
    quizIdValue: string,
    input: PracticeWriteInput,
  ): Promise<PracticeQuiz> {
    this.requireTeachingRole(actor);
    const quizId = toObjectId(quizIdValue);
    const current = await this.quizzes.find(quizId);
    if (!current || current.kind === "exam") throw new PracticeNotFoundError();
    const courseId = toObjectId(input.course_id);
    if (!current.courseId.equals(courseId)) {
      throw new PracticeServiceError(
        409,
        "PRACTICE_QUIZ_COURSE_IMMUTABLE",
        "Course kuis tidak dapat dipindahkan.",
      );
    }
    await this.requireCourseManager(actor, current.courseId);
    await this.requireMaterial(input, current.courseId);
    try {
      await this.quizzes.ensureIndexes();
      await this.quizzes.updateDraft(quizId, input, actor, new Date());
      return this.get(actor, quizId.toHexString());
    } catch (error) {
      throw mapPracticeError(error);
    }
  }

  async publish(actor: Actor, quizIdValue: string): Promise<void> {
    this.requireTeachingRole(actor);
    const quizId = toObjectId(quizIdValue);
    const quiz = await this.quizzes.find(quizId);
    if (!quiz || quiz.kind === "exam") throw new PracticeNotFoundError();
    await this.requireCourseManager(actor, quiz.courseId);
    try {
      await this.quizzes.ensureIndexes();
      await this.quizzes.publish(quizId, actor, new Date());
    } catch (error) {
      throw mapPracticeError(error);
    }
  }

  async startAttempt(actor: Actor, quizIdValue: string): Promise<StartPracticeAttempt> {
    if (actor.role !== "student") {
      throw new PracticeServiceError(
        403,
        "PRACTICE_ATTEMPT_DENIED",
        "Kuis latihan hanya dapat dikerjakan oleh siswa.",
      );
    }
    const quizId = toObjectId(quizIdValue);
    const quiz = await this.quizzes.find(quizId);
    if (!quiz || quiz.kind === "exam" || quiz.status !== "published")
      throw new PracticeNotFoundError();
    await this.requireCourseStudent(actor, quiz.courseId);
    try {
      await this.quizzes.ensureIndexes();
      const attempt = await this.attempts.startAttempt(
        quizId,
        toObjectId(actor.id),
        new Date(),
      );
      const details = await this.quizzes.findWithQuestions(quizId);
      if (!details) throw new PracticeNotFoundError();
      return {
        id: attempt._id.toHexString(),
        quiz_id: quizId.toHexString(),
        attempt_number: attempt.attemptNumber,
        status: attempt.status,
        started_at: attempt.startedAt.toISOString(),
        questions: details.questions.map((question) => toQuestionView(question, false)),
      };
    } catch (error) {
      throw mapPracticeError(error);
    }
  }

  async getAttempt(actor: Actor, attemptIdValue: string): Promise<PracticeAttempt> {
    if (actor.role !== "student") {
      throw new PracticeServiceError(
        403,
        "PRACTICE_ATTEMPT_READ_DENIED",
        "Attempt kuis hanya tersedia untuk pemiliknya.",
      );
    }
    const attemptId = toObjectId(attemptIdValue);
    const attempt = await this.attempts.findAttempt(attemptId, toObjectId(actor.id));
    if (!attempt) throw new PracticeAttemptNotFoundError();
    await this.requireCourseStudent(actor, attempt.courseId);
    const quizRecord = await this.quizzes.find(attempt.quizId);
    if (!quizRecord || quizRecord.kind === "exam") throw new PracticeNotFoundError();
    const quiz = await this.quizzes.findWithQuestions(attempt.quizId);
    if (!quiz) throw new PracticeNotFoundError();
    return this.attemptResponse(attempt, quiz);
  }

  async submitAttempt(
    actor: Actor,
    attemptIdValue: string,
    input: PracticeSubmitInput,
  ): Promise<PracticeAttempt> {
    if (actor.role !== "student") {
      throw new PracticeServiceError(
        403,
        "PRACTICE_ATTEMPT_DENIED",
        "Kuis latihan hanya dapat dikerjakan oleh siswa.",
      );
    }
    const attemptId = toObjectId(attemptIdValue);
    const attempt = await this.attempts.findAttempt(attemptId, toObjectId(actor.id));
    if (!attempt) throw new PracticeAttemptNotFoundError();
    await this.requireCourseStudent(actor, attempt.courseId);
    const quiz = await this.quizzes.find(attempt.quizId);
    if (!quiz || quiz.kind === "exam") throw new PracticeNotFoundError();
    const selected = new Map(
      input.answers.map((answer) => [answer.question_id, answer.selected_option_id]),
    );
    try {
      await this.attempts.submitAttempt(attemptId, toObjectId(actor.id), selected, new Date());
      return await this.getAttempt(actor, attemptId.toHexString());
    } catch (error) {
      throw mapPracticeError(error);
    }
  }

  private async attemptResponse(
    attempt: PracticeAttemptDocument,
    quiz: PracticeQuiz,
  ): Promise<PracticeAttempt> {
    const result = toPracticeAttempt(attempt, quiz.title);
    if (attempt.status !== "submitted") {
      result.questions = quiz.questions.map((question) => toQuestionView(question, false));
      return result;
    }

    const answers = await this.attempts.listAnswers(attempt._id);
    const answersByQuestion = new Map(
      answers.map((answer) => [answer.questionId.toHexString(), answer]),
    );
    result.questions = quiz.questions.map((question) => toQuestionView(question, true));
    result.answers = quiz.questions.map((question) => {
      const answer = answersByQuestion.get(question.id);
      const correctOption = question.options.find((option) => option.is_correct);
      return {
        question_id: question.id,
        selected_option_id: answer?.selectedOptionId?.toHexString() ?? null,
        correct_option_id: correctOption?.id ?? "",
        is_correct: answer?.isCorrect ?? false,
        points_earned: answer?.pointsEarned ?? 0,
        points: question.points,
        explanation: question.explanation ?? "",
      };
    });
    return result;
  }

  private async requireMaterial(input: PracticeWriteInput, courseId: ObjectId): Promise<void> {
    if (!input.material_id) return;
    try {
      await this.quizzes.requireMaterial(courseId, toObjectId(input.material_id));
    } catch (error) {
      throw mapPracticeError(error);
    }
  }

  private async requireCourseStudent(actor: Actor, courseId: ObjectId): Promise<void> {
    if (!(await this.quizzes.courseExists(courseId))) throw referenceInvalid();
    if (
      !(await this.quizzes.hasCourseMembership(
        "courseStudents",
        "studentId",
        courseId,
        toObjectId(actor.id),
      ))
    ) {
      throw new PracticeServiceError(
        403,
        "COURSE_ACCESS_DENIED",
        "Course tidak tersedia untuk akun ini.",
      );
    }
  }

  private async requireCourseManager(actor: Actor, courseId: ObjectId): Promise<void> {
    if (!(await this.quizzes.courseExists(courseId))) throw referenceInvalid();
    if (
      !(await this.quizzes.hasCourseMembership(
        "courseTeachers",
        "teacherId",
        courseId,
        toObjectId(actor.id),
      ))
    ) {
      throw new PracticeServiceError(
        403,
        "COURSE_ACCESS_DENIED",
        "Course tidak tersedia untuk akun ini.",
      );
    }
  }

  private requirePracticeRole(actor: Actor): void {
    if (!PRACTICE_ROLES.has(actor.role)) throw denied("PRACTICE_QUIZZES_READ_DENIED");
  }

  private requireTeachingRole(actor: Actor): void {
    if (!TEACHING_ROLES.has(actor.role)) {
      throw new PracticeServiceError(
        403,
        "PRACTICE_QUIZ_WRITE_DENIED",
        "Hanya guru yang ditugaskan dapat mengelola kuis latihan.",
      );
    }
  }
}

function toObjectId(value: string): ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value) || !ObjectId.isValid(value)) {
    throw new PracticeServiceError(400, "INVALID_ID", "ID data tidak valid.");
  }
  return new ObjectId(value);
}

function referenceInvalid(): PracticeServiceError {
  return new PracticeServiceError(
    422,
    "ACADEMIC_REFERENCE_INVALID",
    "Course yang dipilih tidak tersedia.",
  );
}

function denied(code: string): PracticeServiceError {
  return new PracticeServiceError(403, code, "Kuis latihan tidak tersedia untuk role ini.");
}

function mapPracticeError(error: unknown): PracticeServiceError {
  if (error instanceof PracticeServiceError) return error;
  if (error instanceof PracticeNotFoundError) {
    return new PracticeServiceError(
      404,
      "PRACTICE_QUIZ_NOT_FOUND",
      "Kuis latihan tidak ditemukan.",
    );
  }
  if (error instanceof PracticeLockedError) {
    return new PracticeServiceError(
      409,
      "PRACTICE_QUIZ_LOCKED",
      "Kuis yang sudah dipublikasikan tidak dapat diubah.",
    );
  }
  if (error instanceof PracticeAttemptsLimitError) {
    return new PracticeServiceError(
      409,
      "PRACTICE_ATTEMPTS_LIMIT",
      "Kesempatan mengerjakan kuis sudah habis.",
    );
  }
  if (error instanceof PracticeAttemptNotFoundError) {
    return new PracticeServiceError(
      404,
      "PRACTICE_ATTEMPT_NOT_FOUND",
      "Attempt kuis tidak ditemukan.",
    );
  }
  if (error instanceof PracticeAttemptClosedError) {
    return new PracticeServiceError(
      409,
      "PRACTICE_ATTEMPT_CLOSED",
      "Attempt kuis sudah dikumpulkan.",
    );
  }
  if (error instanceof PracticeAnswerInvalidError) {
    return new PracticeServiceError(
      422,
      "PRACTICE_ANSWER_INVALID",
      "Pilihan jawaban tidak sesuai dengan pertanyaan.",
    );
  }
  if (error instanceof PracticeMaterialInvalidError) {
    return new PracticeServiceError(
      422,
      "PRACTICE_MATERIAL_INVALID",
      "Materi yang dipilih tidak tersedia di course ini.",
    );
  }
  return new PracticeServiceError(
    500,
    "PRACTICE_QUIZ_FAILED",
    "Data kuis latihan belum dapat diproses.",
  );
}
