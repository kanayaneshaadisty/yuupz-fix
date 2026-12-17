import "server-only";

import { ObjectId } from "mongodb";

import type { ExamListQuery, ExamWriteInput } from "@/features/exams/schemas/exam-schemas";
import type {
  OnlineExam,
  OnlineExamAttempt,
  OnlineExamAttemptRow,
} from "@/features/exams/types/exam";
import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";
import {
  PracticeAnswerInvalidError,
  PracticeAttemptClosedError,
  PracticeAttemptExpiredError,
  PracticeAttemptNotFoundError,
  PracticeAttemptsLimitError,
  PracticeNotFoundError,
} from "@/server/practice/practice-errors";
import type { PracticeQuizDocument } from "@/server/practice/practice-repository";
import { onlineExamDeadline } from "@/features/exams/lib/exam-deadline";
import {
  OnlineExamRepository,
  OnlineExamRepositoryConflictError,
  OnlineExamRepositoryStillOpenError,
  OnlineExamRepositoryWindowPassedError,
} from "@/server/exams/exam-repository";
import { OnlineExamServiceError } from "@/server/exams/exam-errors";

const TEACHER = "teacher";
const STUDENT = "student";

export class OnlineExamService {
  constructor(private readonly repository: OnlineExamRepository) {}

  static async connect(): Promise<OnlineExamService> {
    return new OnlineExamService(new OnlineExamRepository(await getMongoDatabase()));
  }

  async list(actor: Actor, query: ExamListQuery) {
    this.requireLearningRole(actor);
    try {
      return await this.repository.list(query, actor, new Date());
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  async get(actor: Actor, examIdValue: string): Promise<OnlineExam> {
    this.requireTeacher(actor);
    const examId = toObjectId(examIdValue);
    try {
      const result = await this.repository.findExamWithQuestions(examId);
      if (!result) throw notFound();
      await this.requireCourseTeacher(actor, result.exam.courseId);
      return examView(result.exam, result.details.course_name, result.details.questions);
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  async create(actor: Actor, input: ExamWriteInput): Promise<OnlineExam> {
    this.requireTeacher(actor);
    const courseId = toObjectId(input.course_id);
    const openAt = new Date(input.open_at);
    const closeAt = new Date(input.close_at);
    if (closeAt <= openAt) throw invalidSchedule();
    if (!(await this.repository.courseExists(courseId))) throw invalidReference();
    await this.requireCourseTeacher(actor, courseId);
    const now = new Date();
    const exam: PracticeQuizDocument = {
      _id: new ObjectId(),
      courseId,
      materialId: null,
      authorId: toObjectId(actor.id),
      title: input.title.trim(),
      instructions: input.instructions.trim(),
      position: 1,
      maxAttempts: 1,
      status: "draft",
      publishedAt: null,
      kind: "exam",
      openAt,
      closeAt,
      durationMinutes: input.duration_minutes,
      resultsPublishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.repository.ensureIndexes();
      await this.repository.create(exam, input, actor);
      return await this.get(actor, exam._id.toHexString());
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  async update(actor: Actor, examIdValue: string, input: ExamWriteInput): Promise<OnlineExam> {
    this.requireTeacher(actor);
    const examId = toObjectId(examIdValue);
    const current = await this.repository.findExam(examId);
    if (!current) throw notFound();
    if (!current.courseId.equals(toObjectId(input.course_id))) throw courseImmutable();
    const openAt = new Date(input.open_at);
    const closeAt = new Date(input.close_at);
    if (closeAt <= openAt) throw invalidSchedule();
    await this.requireCourseTeacher(actor, current.courseId);
    try {
      await this.repository.ensureIndexes();
      await this.repository.updateDraft(current, input, actor, new Date());
      return await this.get(actor, examId.toHexString());
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  async publish(actor: Actor, examIdValue: string): Promise<void> {
    this.requireTeacher(actor);
    const examId = toObjectId(examIdValue);
    const exam = await this.repository.findExam(examId);
    if (!exam) throw notFound();
    await this.requireCourseTeacher(actor, exam.courseId);
    try {
      await this.repository.ensureIndexes();
      await this.repository.publish(examId, actor, new Date());
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  async publishResults(actor: Actor, examIdValue: string): Promise<void> {
    this.requireTeacher(actor);
    const examId = toObjectId(examIdValue);
    const exam = await this.repository.findExam(examId);
    if (!exam) throw notFound();
    await this.requireCourseTeacher(actor, exam.courseId);
    try {
      await this.repository.ensureIndexes();
      await this.repository.publishResults(examId, actor, new Date());
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  async listAttempts(actor: Actor, examIdValue: string): Promise<OnlineExamAttemptRow[]> {
    this.requireTeacher(actor);
    const exam = await this.repository.findExam(toObjectId(examIdValue));
    if (!exam) throw notFound();
    await this.requireCourseTeacher(actor, exam.courseId);
    try {
      return await this.repository.listAttempts(exam, new Date());
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  async startAttempt(actor: Actor, examIdValue: string): Promise<OnlineExamAttempt> {
    this.requireStudent(actor);
    const examId = toObjectId(examIdValue);
    const exam = await this.repository.findExam(examId);
    if (!exam || exam.status !== "published") throw notFound();
    const studentId = toObjectId(actor.id);
    await this.requireCourseStudent(actor, exam.courseId);
    try {
      const existing = await this.repository.findStudentAttempt(examId, studentId);
      if (existing) return await this.getStudentAttempt(actor, existing._id.toHexString());

      const now = new Date();
      if (!exam.openAt || now < exam.openAt) throw notOpenYet();
      if (!exam.closeAt || now >= exam.closeAt) throw windowClosed();
      await this.repository.ensureIndexes();
      const attempt = await this.repository.startAttempt(examId, studentId, now);
      return await this.getStudentAttempt(actor, attempt._id.toHexString());
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  async getStudentAttempt(actor: Actor, attemptIdValue: string): Promise<OnlineExamAttempt> {
    this.requireStudent(actor);
    const attemptId = toObjectId(attemptIdValue);
    const studentId = toObjectId(actor.id);
    try {
      const attempt = await this.repository.findAttempt(attemptId, studentId);
      if (!attempt) throw new PracticeAttemptNotFoundError();
      await this.requireCourseStudent(actor, attempt.courseId);
      const exam = await this.repository.findExam(attempt.quizId);
      if (!exam) throw notFound();
      const result = await this.repository.getStudentAttempt(exam, attempt, new Date());
      if (!result) throw notFound();
      return result;
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  async submitAttempt(
    actor: Actor,
    attemptIdValue: string,
    answers: { question_id: string; selected_option_id: string }[],
  ): Promise<OnlineExamAttempt> {
    this.requireStudent(actor);
    const attemptId = toObjectId(attemptIdValue);
    const studentId = toObjectId(actor.id);
    try {
      const attempt = await this.repository.findAttempt(attemptId, studentId);
      if (!attempt) throw new PracticeAttemptNotFoundError();
      await this.requireCourseStudent(actor, attempt.courseId);
      const exam = await this.repository.findExam(attempt.quizId);
      if (!exam) throw notFound();

      const selected = new Map(
        answers.map((answer) => [answer.question_id, answer.selected_option_id]),
      );
      const deadline = examDeadline(exam, attempt.startedAt);
      await this.repository.submitAttempt(attemptId, studentId, selected, new Date(), deadline);
      return await this.getStudentAttempt(actor, attemptId.toHexString());
    } catch (error) {
      throw mapOnlineExamError(error);
    }
  }

  private async requireCourseTeacher(actor: Actor, courseId: ObjectId): Promise<void> {
    if (
      !(await this.repository.hasCourseMembership("teacher", courseId, toObjectId(actor.id)))
    ) {
      throw accessDenied();
    }
  }

  private async requireCourseStudent(actor: Actor, courseId: ObjectId): Promise<void> {
    if (
      !(await this.repository.hasCourseMembership("student", courseId, toObjectId(actor.id)))
    ) {
      throw accessDenied();
    }
  }

  private requireTeacher(actor: Actor): void {
    if (actor.role !== TEACHER) throw accessDenied();
  }

  private requireStudent(actor: Actor): void {
    if (actor.role !== STUDENT) throw accessDenied();
  }

  private requireLearningRole(actor: Actor): void {
    if (actor.role !== TEACHER && actor.role !== STUDENT) throw accessDenied();
  }
}

function examView(
  exam: PracticeQuizDocument,
  courseName: string,
  questions: OnlineExam["questions"] = [],
): OnlineExam {
  const questionList = questions ?? [];
  return {
    id: exam._id.toHexString(),
    course_id: exam.courseId.toHexString(),
    course_name: courseName,
    title: exam.title,
    instructions: exam.instructions,
    open_at: exam.openAt?.toISOString() ?? "",
    close_at: exam.closeAt?.toISOString() ?? "",
    duration_minutes: exam.durationMinutes ?? 0,
    status: exam.status === "published" ? "published" : "draft",
    published_at: exam.publishedAt?.toISOString() ?? null,
    results_published_at: exam.resultsPublishedAt?.toISOString() ?? null,
    question_count: questionList.length,
    max_score: questionList.reduce((total, question) => total + question.points, 0),
    questions: questionList,
  };
}

function examDeadline(exam: PracticeQuizDocument, startedAt: Date): Date {
  return onlineExamDeadline(startedAt, exam.closeAt, exam.durationMinutes);
}

function toObjectId(value: string): ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value) || !ObjectId.isValid(value)) {
    throw new OnlineExamServiceError(400, "INVALID_ID", "ID data tidak valid.");
  }
  return new ObjectId(value);
}

function notFound(): OnlineExamServiceError {
  return new OnlineExamServiceError(
    404,
    "ONLINE_EXAM_NOT_FOUND",
    "Ujian online tidak ditemukan.",
  );
}

function accessDenied(): OnlineExamServiceError {
  return new OnlineExamServiceError(
    403,
    "ONLINE_EXAM_ACCESS_DENIED",
    "Ujian online tidak tersedia untuk akun ini.",
  );
}

function invalidReference(): OnlineExamServiceError {
  return new OnlineExamServiceError(
    422,
    "ONLINE_EXAM_REFERENCE_INVALID",
    "Course tidak tersedia.",
  );
}

function courseImmutable(): OnlineExamServiceError {
  return new OnlineExamServiceError(
    409,
    "ONLINE_EXAM_COURSE_IMMUTABLE",
    "Course ujian tidak dapat dipindahkan.",
  );
}

function invalidSchedule(): OnlineExamServiceError {
  return new OnlineExamServiceError(
    422,
    "ONLINE_EXAM_SCHEDULE_INVALID",
    "Waktu tutup harus setelah waktu buka.",
  );
}

function notOpenYet(): OnlineExamServiceError {
  return new OnlineExamServiceError(409, "ONLINE_EXAM_NOT_OPEN", "Ujian belum dibuka.");
}

function windowClosed(): OnlineExamServiceError {
  return new OnlineExamServiceError(
    409,
    "ONLINE_EXAM_WINDOW_CLOSED",
    "Waktu ujian sudah berakhir.",
  );
}

function mapOnlineExamError(error: unknown): OnlineExamServiceError {
  if (error instanceof OnlineExamServiceError) return error;
  if (error instanceof PracticeNotFoundError || error instanceof PracticeAttemptNotFoundError) {
    return notFound();
  }
  if (error instanceof PracticeAttemptsLimitError) {
    return new OnlineExamServiceError(
      409,
      "ONLINE_EXAM_ATTEMPT_USED",
      "Kesempatan ujian ini sudah digunakan.",
    );
  }
  if (error instanceof PracticeAttemptExpiredError) {
    return new OnlineExamServiceError(
      409,
      "ONLINE_EXAM_EXPIRED",
      "Batas waktu ujian sudah berakhir.",
    );
  }
  if (error instanceof PracticeAttemptClosedError) {
    return new OnlineExamServiceError(
      409,
      "ONLINE_EXAM_ALREADY_SUBMITTED",
      "Jawaban ujian sudah dikumpulkan.",
    );
  }
  if (error instanceof PracticeAnswerInvalidError) {
    return new OnlineExamServiceError(
      422,
      "ONLINE_EXAM_ANSWER_INVALID",
      "Pilihan jawaban tidak sesuai dengan pertanyaan.",
    );
  }
  if (error instanceof OnlineExamRepositoryWindowPassedError) {
    return windowClosed();
  }
  if (error instanceof OnlineExamRepositoryStillOpenError) {
    return new OnlineExamServiceError(
      409,
      "ONLINE_EXAM_RESULTS_NOT_READY",
      "Hasil dapat dibuka setelah waktu ujian berakhir.",
    );
  }
  if (error instanceof OnlineExamRepositoryConflictError) {
    return new OnlineExamServiceError(
      409,
      "ONLINE_EXAM_DRAFT_LOCKED",
      "Ujian tidak dapat diubah pada status ini.",
    );
  }
  return new OnlineExamServiceError(
    500,
    "ONLINE_EXAM_FAILED",
    "Ujian online belum dapat diproses.",
  );
}
