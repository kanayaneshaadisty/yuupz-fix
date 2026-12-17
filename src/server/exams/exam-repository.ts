import "server-only";

import { ObjectId, type ClientSession, type Db, type Document, type WithId } from "mongodb";

import type { ExamListQuery, ExamWriteInput } from "@/features/exams/schemas/exam-schemas";
import type {
  OnlineExam,
  OnlineExamAttemptRow,
  OnlineExamAttemptStatus,
} from "@/features/exams/types/exam";
import { onlineExamDeadline } from "@/features/exams/lib/exam-deadline";
import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";
import {
  PracticeAttemptRepository,
  type PracticeAttemptDocument,
  toPracticeAttempt,
  toQuestionView,
} from "@/server/practice/practice-attempt-repository";
import {
  PracticeRepository,
  type PracticeQuestionDocument,
  type PracticeQuizDocument,
} from "@/server/practice/practice-repository";

type MembershipDocument = { courseId: ObjectId; teacherId?: ObjectId; studentId?: ObjectId };
type UserDocument = { _id: ObjectId; name: string; username: string; role: string };
type AttemptSummary = Pick<
  PracticeAttemptDocument,
  "_id" | "status" | "score" | "startedAt" | "submittedAt"
>;
type ExamAggregate = PracticeQuizDocument & {
  courseName: string;
  questionCount: number;
  maxScore: number;
  attempts: AttemptSummary[];
};

export class OnlineExamRepository {
  private readonly practice: PracticeRepository;
  private readonly attempts: PracticeAttemptRepository;

  constructor(private readonly database: Db) {
    this.practice = new PracticeRepository(database);
    this.attempts = new PracticeAttemptRepository(database);
  }

  static async connect(): Promise<OnlineExamRepository> {
    return new OnlineExamRepository(await getMongoDatabase());
  }

  async ensureIndexes(): Promise<void> {
    await this.practice.ensureIndexes();
    await this.database
      .collection<PracticeQuizDocument>("practiceQuizzes")
      .createIndex(
        { kind: 1, courseId: 1, status: 1, openAt: 1 },
        { name: "online_exams_course_status_open_idx" },
      );
  }

  async courseExists(courseId: ObjectId): Promise<boolean> {
    return this.practice.courseExists(courseId);
  }

  async hasCourseMembership(
    role: "teacher" | "student",
    courseId: ObjectId,
    actorId: ObjectId,
  ): Promise<boolean> {
    return this.practice.hasCourseMembership(
      role === "teacher" ? "courseTeachers" : "courseStudents",
      role === "teacher" ? "teacherId" : "studentId",
      courseId,
      actorId,
    );
  }

  async list(
    query: ExamListQuery,
    actor: Actor,
    now: Date,
  ): Promise<{ rows: OnlineExam[]; total: number }> {
    const isStudent = actor.role === "student";
    const memberField = isStudent ? "studentId" : "teacherId";
    const memberships = await this.database
      .collection<MembershipDocument>(isStudent ? "courseStudents" : "courseTeachers")
      .find({ [memberField]: new ObjectId(actor.id) }, { projection: { courseId: 1 } })
      .toArray();
    const courseIds = memberships.map((membership) => membership.courseId);
    const match: Document = {
      kind: "exam",
      courseId: query.course_id
        ? {
            $in: courseIds.filter((id) => id.equals(new ObjectId(query.course_id!))),
          }
        : { $in: courseIds },
    };
    if (isStudent) match.status = "published";

    const collection = this.database.collection<PracticeQuizDocument>("practiceQuizzes");
    const total = await collection.countDocuments(match);
    const attemptExpressions: Document[] = [{ $eq: ["$quizId", "$$examId"] }];
    if (isStudent) {
      attemptExpressions.push({ $eq: ["$studentId", new ObjectId(actor.id)] });
    }
    const pipeline: Document[] = [
      { $match: match },
      {
        $lookup: {
          from: "courses",
          localField: "courseId",
          foreignField: "_id",
          as: "course",
        },
      },
      { $unwind: "$course" },
      {
        $lookup: {
          from: "practiceQuizQuestions",
          let: { examId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$quizId", "$$examId"] } } },
            { $group: { _id: null, count: { $sum: 1 }, score: { $sum: "$points" } } },
          ],
          as: "questionStats",
        },
      },
      {
        $lookup: {
          from: "practiceQuizAttempts",
          let: { examId: "$_id" },
          pipeline: [
            { $match: { $expr: { $and: attemptExpressions } } },
            { $sort: { startedAt: -1 } },
            { $project: { status: 1, score: 1, startedAt: 1, submittedAt: 1 } },
            ...(isStudent ? [{ $limit: 1 }] : []),
          ],
          as: "attempts",
        },
      },
      {
        $set: {
          courseName: "$course.name",
          questionCount: { $ifNull: [{ $arrayElemAt: ["$questionStats.count", 0] }, 0] },
          maxScore: { $ifNull: [{ $arrayElemAt: ["$questionStats.score", 0] }, 0] },
        },
      },
      { $sort: { "course.name": 1, openAt: 1, createdAt: -1 } },
      {
        $facet: {
          records: [
            { $skip: (query.page - 1) * query.per_page },
            { $limit: query.per_page },
            { $project: { course: 0, questionStats: 0 } },
          ],
        },
      },
    ];
    const [result] = await collection
      .aggregate<{ records: WithId<ExamAggregate>[] }>(pipeline)
      .toArray();

    return {
      rows: (result?.records ?? []).map((row) => examSummary(row, isStudent, now)),
      total,
    };
  }

  async findExam(examId: ObjectId): Promise<PracticeQuizDocument | null> {
    return this.database
      .collection<PracticeQuizDocument>("practiceQuizzes")
      .findOne({ _id: examId, kind: "exam" });
  }

  async findExamWithQuestions(examId: ObjectId) {
    const exam = await this.findExam(examId);
    if (!exam) return null;
    const details = await this.practice.findWithQuestions(examId);
    return details ? { exam, details } : null;
  }

  async create(exam: PracticeQuizDocument, input: ExamWriteInput, actor: Actor): Promise<void> {
    await this.practice.create(exam, input.questions, actor);
  }

  async updateDraft(
    exam: PracticeQuizDocument,
    input: ExamWriteInput,
    actor: Actor,
    now: Date,
  ): Promise<void> {
    await this.transaction(async (session) => {
      const collection = this.database.collection<PracticeQuizDocument>("practiceQuizzes");
      const current = await collection.findOne(
        { _id: exam._id, kind: "exam", status: "draft" },
        { session },
      );
      if (!current) throw new OnlineExamRepositoryConflictError();
      const attemptCount = await this.database
        .collection<PracticeAttemptDocument>("practiceQuizAttempts")
        .countDocuments({ quizId: current._id }, { session, limit: 1 });
      if (attemptCount) throw new OnlineExamRepositoryConflictError();

      const updated = await collection.updateOne(
        { _id: current._id, kind: "exam", status: "draft" },
        {
          $set: {
            title: input.title.trim(),
            instructions: input.instructions.trim(),
            openAt: new Date(input.open_at),
            closeAt: new Date(input.close_at),
            durationMinutes: input.duration_minutes,
            updatedAt: now,
          },
        },
        { session },
      );
      if (!updated.modifiedCount) throw new OnlineExamRepositoryConflictError();
      await this.practice.deleteQuestions(current._id, session);
      await this.practice.insertQuestions(current, input.questions, session);
      await this.practice.recordAudit(
        actor,
        "online_exam.updated",
        "online_exam",
        current._id,
        session,
      );
    });
  }

  async publish(examId: ObjectId, actor: Actor, now: Date): Promise<void> {
    await this.transaction(async (session) => {
      const collection = this.database.collection<PracticeQuizDocument>("practiceQuizzes");
      const exam = await collection.findOne(
        { _id: examId, kind: "exam", status: "draft" },
        { session },
      );
      if (!exam) throw new OnlineExamRepositoryConflictError();
      if (!exam.closeAt || exam.closeAt <= now)
        throw new OnlineExamRepositoryWindowPassedError();
      const questionCount = await this.database
        .collection<PracticeQuestionDocument>("practiceQuizQuestions")
        .countDocuments({ quizId: examId }, { session, limit: 1 });
      if (!questionCount) throw new OnlineExamRepositoryConflictError();

      const result = await collection.updateOne(
        { _id: examId, kind: "exam", status: "draft" },
        { $set: { status: "published", publishedAt: now, updatedAt: now } },
        { session },
      );
      if (!result.modifiedCount) throw new OnlineExamRepositoryConflictError();
      await this.practice.recordAudit(
        actor,
        "online_exam.published",
        "online_exam",
        examId,
        session,
      );
    });
  }

  async publishResults(examId: ObjectId, actor: Actor, now: Date): Promise<void> {
    await this.transaction(async (session) => {
      const collection = this.database.collection<PracticeQuizDocument>("practiceQuizzes");
      const exam = await collection.findOne(
        { _id: examId, kind: "exam", status: "published" },
        { session },
      );
      if (!exam) throw new OnlineExamRepositoryConflictError();
      if (exam.resultsPublishedAt) return;
      if (!exam.closeAt || now < exam.closeAt) throw new OnlineExamRepositoryStillOpenError();

      const updated = await collection.updateOne(
        { _id: examId, kind: "exam", status: "published", resultsPublishedAt: null },
        { $set: { resultsPublishedAt: now, updatedAt: now } },
        { session },
      );
      if (!updated.modifiedCount) throw new OnlineExamRepositoryConflictError();
      await this.practice.recordAudit(
        actor,
        "online_exam.results_published",
        "online_exam",
        examId,
        session,
      );
    });
  }

  async findStudentAttempt(examId: ObjectId, studentId: ObjectId) {
    return this.attempts.findAttemptByQuizAndStudent(examId, studentId);
  }

  async startAttempt(examId: ObjectId, studentId: ObjectId, now: Date) {
    return this.attempts.startAttempt(examId, studentId, now);
  }

  async findAttempt(attemptId: ObjectId, studentId: ObjectId) {
    return this.attempts.findAttempt(attemptId, studentId);
  }

  async submitAttempt(
    attemptId: ObjectId,
    studentId: ObjectId,
    selected: Map<string, string>,
    now: Date,
    deadline: Date,
  ): Promise<void> {
    return this.attempts.submitAttempt(attemptId, studentId, selected, now, deadline);
  }

  async listAnswers(attemptId: ObjectId) {
    return this.attempts.listAnswers(attemptId);
  }

  async listAttempts(exam: PracticeQuizDocument, now: Date): Promise<OnlineExamAttemptRow[]> {
    const attempts = await this.database
      .collection<PracticeAttemptDocument>("practiceQuizAttempts")
      .find({ quizId: exam._id })
      .sort({ startedAt: 1, _id: 1 })
      .toArray();
    const studentIds = attempts.map((attempt) => attempt.studentId);
    const students = studentIds.length
      ? await this.database
          .collection<UserDocument>("user")
          .find(
            { _id: { $in: studentIds }, role: "student" },
            { projection: { _id: 1, name: 1, username: 1, role: 1 } },
          )
          .toArray()
      : [];
    const studentsById = new Map(
      students.map((student) => [student._id.toHexString(), student]),
    );
    return attempts.flatMap((attempt) => {
      const student = studentsById.get(attempt.studentId.toHexString());
      if (!student) return [];
      const deadline = examDeadline(exam, attempt.startedAt);
      const status = attemptStatus(attempt, deadline, now);
      return [
        {
          id: attempt._id.toHexString(),
          student_id: student._id.toHexString(),
          student_name: student.name,
          identifier: student.username,
          status,
          score: attempt.status === "submitted" ? attempt.score : null,
          max_score: attempt.maxScore,
          started_at: attempt.startedAt.toISOString(),
          submitted_at: attempt.submittedAt?.toISOString() ?? null,
        },
      ];
    });
  }

  async getStudentAttempt(
    exam: PracticeQuizDocument,
    attempt: PracticeAttemptDocument,
    now: Date,
  ) {
    const details = await this.practice.findWithQuestions(exam._id);
    if (!details) return null;
    const deadline = examDeadline(exam, attempt.startedAt);
    const status = attemptStatus(attempt, deadline, now);
    const resultsPublished = Boolean(exam.resultsPublishedAt);
    const base = toPracticeAttempt(attempt, exam.title);
    const response = {
      id: base.id,
      exam_id: base.quiz_id,
      exam_title: base.quiz_title,
      instructions: exam.instructions,
      status,
      started_at: base.started_at,
      deadline_at: deadline.toISOString(),
      remaining_seconds:
        status === "in_progress"
          ? Math.max(0, Math.ceil((deadline.getTime() - now.getTime()) / 1_000))
          : 0,
      max_score: base.max_score,
      score: resultsPublished && attempt.status === "submitted" ? attempt.score : null,
      results_published_at: exam.resultsPublishedAt?.toISOString() ?? null,
    };
    if (status === "in_progress") {
      return {
        ...response,
        questions: details.questions.map((question) => toQuestionView(question, false)),
      };
    }
    if (!resultsPublished || attempt.status !== "submitted") return response;

    const answers = await this.attempts.listAnswers(attempt._id);
    const answersByQuestion = new Map(
      answers.map((answer) => [answer.questionId.toHexString(), answer]),
    );
    return {
      ...response,
      questions: details.questions.map((question) => toQuestionView(question, true)),
      answers: details.questions.map((question) => {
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
      }),
    };
  }

  private async transaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = this.database.client.startSession();
    try {
      return (await session.withTransaction(() => operation(session))) as T;
    } finally {
      await session.endSession();
    }
  }
}

export class OnlineExamRepositoryConflictError extends Error {}
export class OnlineExamRepositoryWindowPassedError extends Error {}
export class OnlineExamRepositoryStillOpenError extends Error {}

function examSummary(row: ExamAggregate, isStudent: boolean, now: Date): OnlineExam {
  const exam: OnlineExam = {
    id: row._id.toHexString(),
    course_id: row.courseId.toHexString(),
    course_name: row.courseName,
    title: row.title,
    instructions: row.instructions,
    open_at: row.openAt?.toISOString() ?? "",
    close_at: row.closeAt?.toISOString() ?? "",
    duration_minutes: row.durationMinutes ?? 0,
    status: row.status === "published" ? "published" : "draft",
    published_at: row.publishedAt?.toISOString() ?? null,
    results_published_at: row.resultsPublishedAt?.toISOString() ?? null,
    question_count: row.questionCount,
    max_score: row.maxScore,
    ...(!isStudent ? { attempt_count: row.attempts.length } : {}),
  };
  if (!isStudent) return exam;
  const attempt = row.attempts[0];
  if (!attempt) return { ...exam, attempt_id: null, attempt_status: null };
  const deadline = examDeadline(row, attempt.startedAt);
  const status = attemptStatus(attempt, deadline, now);
  return {
    ...exam,
    attempt_id: attempt._id.toHexString(),
    attempt_status: status,
    ...(row.resultsPublishedAt && attempt.status === "submitted"
      ? { score: attempt.score }
      : {}),
  };
}

function examDeadline(exam: PracticeQuizDocument, startedAt: Date): Date {
  return onlineExamDeadline(startedAt, exam.closeAt, exam.durationMinutes);
}

function attemptStatus(
  attempt: Pick<PracticeAttemptDocument, "status">,
  deadline: Date,
  now: Date,
): OnlineExamAttemptStatus {
  return attempt.status === "in_progress" && now >= deadline ? "expired" : attempt.status;
}
