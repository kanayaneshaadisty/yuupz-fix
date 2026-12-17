import "server-only";

import { ObjectId, type ClientSession, type Db, type Document, type WithId } from "mongodb";

import type {
  PracticeListQuery,
  PracticeWriteInput,
} from "@/features/practice/schemas/practice-schemas";
import type { PracticeQuestion, PracticeQuiz } from "@/features/practice/types/practice";
import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";
import {
  PracticeLockedError,
  PracticeMaterialInvalidError,
  PracticeNotFoundError,
} from "@/server/practice/practice-errors";

export type PracticeQuizDocument = Document & {
  _id: ObjectId;
  courseId: ObjectId;
  materialId: ObjectId | null;
  authorId: ObjectId;
  title: string;
  instructions: string;
  position: number;
  maxAttempts: number;
  status: "draft" | "published" | "archived";
  publishedAt: Date | null;
  kind?: "practice" | "exam";
  openAt?: Date | null;
  closeAt?: Date | null;
  durationMinutes?: number | null;
  resultsPublishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PracticeQuestionDocument = Document & {
  _id: ObjectId;
  quizId: ObjectId;
  courseId: ObjectId;
  prompt: string;
  explanation: string;
  points: number;
  position: number;
  createdAt: Date;
};

export type PracticeOptionDocument = Document & {
  _id: ObjectId;
  questionId: ObjectId;
  content: string;
  isCorrect: boolean;
  position: number;
};

export type PracticeQuizAggregate = PracticeQuizDocument & {
  courseName: string;
  questionCount: number;
  maxScore: number;
  attemptCount: number;
  bestScore: number | null;
};

export class PracticeRepository {
  constructor(private readonly database: Db) {}

  static async connect(): Promise<PracticeRepository> {
    return new PracticeRepository(await getMongoDatabase());
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.database
        .collection<PracticeQuizDocument>("practiceQuizzes")
        .createIndex(
          { courseId: 1, status: 1, position: 1, createdAt: 1 },
          { name: "practice_quizzes_course_status_position_idx" },
        ),
      this.database
        .collection<PracticeQuestionDocument>("practiceQuizQuestions")
        .createIndex(
          { quizId: 1, position: 1 },
          { name: "practice_questions_quiz_position_idx" },
        ),
      this.database
        .collection<PracticeOptionDocument>("practiceQuizOptions")
        .createIndex(
          { questionId: 1, position: 1 },
          { name: "practice_options_question_position_idx" },
        ),
      this.database
        .collection("practiceQuizAttempts")
        .createIndex(
          { quizId: 1, studentId: 1, attemptNumber: 1 },
          { unique: true, name: "practice_attempt_number_uidx" },
        ),
      this.database.collection("practiceQuizAttempts").createIndex(
        { quizId: 1, studentId: 1 },
        {
          unique: true,
          name: "practice_open_attempt_uidx",
          partialFilterExpression: { status: "in_progress" },
        },
      ),
      this.database
        .collection("practiceQuizAnswers")
        .createIndex(
          { attemptId: 1, questionId: 1 },
          { unique: true, name: "practice_answer_question_uidx" },
        ),
    ]);
  }

  async courseExists(courseId: ObjectId): Promise<boolean> {
    return Boolean(
      await this.database
        .collection("courses")
        .findOne({ _id: courseId }, { projection: { _id: 1 } }),
    );
  }

  async materialExists(courseId: ObjectId, materialId: ObjectId): Promise<boolean> {
    return Boolean(
      await this.database
        .collection("courseMaterials")
        .findOne({ _id: materialId, courseId }, { projection: { _id: 1 } }),
    );
  }

  async hasCourseMembership(
    collectionName: "courseTeachers" | "courseStudents",
    memberField: "teacherId" | "studentId",
    courseId: ObjectId,
    actorId: ObjectId,
  ): Promise<boolean> {
    return Boolean(
      await this.database
        .collection(collectionName)
        .findOne({ courseId, [memberField]: actorId }, { projection: { _id: 1 } }),
    );
  }

  async list(
    query: PracticeListQuery,
    actor: Actor,
  ): Promise<{ rows: PracticeQuiz[]; total: number }> {
    const match: Document = { kind: { $ne: "exam" } };
    if (query.course_id) match.courseId = new ObjectId(query.course_id);
    if (actor.role === "student") match.status = "published";

    if (actor.role === "student" || actor.role === "teacher") {
      const isStudent = actor.role === "student";
      const membership = await this.database
        .collection(isStudent ? "courseStudents" : "courseTeachers")
        .find(
          { [isStudent ? "studentId" : "teacherId"]: new ObjectId(actor.id) },
          { projection: { courseId: 1 } },
        )
        .toArray();
      const ids = membership.map((item) => item.courseId as ObjectId);
      match.courseId = query.course_id
        ? { $in: ids.filter((id) => id.equals(new ObjectId(query.course_id!))) }
        : { $in: ids };
    }

    const total = await this.database
      .collection<PracticeQuizDocument>("practiceQuizzes")
      .countDocuments(match);
    const pagePipeline: Document[] = [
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
          let: { quizId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$quizId", "$$quizId"] } } },
            { $group: { _id: null, count: { $sum: 1 }, score: { $sum: "$points" } } },
          ],
          as: "questionStats",
        },
      },
      {
        $lookup: {
          from: "practiceQuizAttempts",
          let: { quizId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$quizId", "$$quizId"] },
                    { $eq: ["$studentId", new ObjectId(actor.id)] },
                  ],
                },
              },
            },
            { $project: { status: 1, score: 1 } },
          ],
          as: "studentAttempts",
        },
      },
      {
        $set: {
          courseName: "$course.name",
          questionCount: { $ifNull: [{ $arrayElemAt: ["$questionStats.count", 0] }, 0] },
          maxScore: { $ifNull: [{ $arrayElemAt: ["$questionStats.score", 0] }, 0] },
          attemptCount: { $size: "$studentAttempts" },
          bestScore: {
            $max: {
              $map: {
                input: {
                  $filter: {
                    input: "$studentAttempts",
                    as: "attempt",
                    cond: { $eq: ["$$attempt.status", "submitted"] },
                  },
                },
                as: "attempt",
                in: "$$attempt.score",
              },
            },
          },
        },
      },
      { $sort: { "course.name": 1, position: 1, createdAt: 1 } },
      {
        $facet: {
          records: [
            { $skip: (query.page - 1) * query.per_page },
            { $limit: query.per_page },
            { $project: { course: 0, questionStats: 0, studentAttempts: 0 } },
          ],
        },
      },
    ];
    const [pageResult] = await this.database
      .collection<PracticeQuizDocument>("practiceQuizzes")
      .aggregate<{ records: WithId<PracticeQuizAggregate>[] }>(pagePipeline)
      .toArray();
    return {
      rows: (pageResult?.records ?? []).map((row) => toPracticeQuiz(row, [])),
      total,
    };
  }

  async find(quizId: ObjectId): Promise<PracticeQuizDocument | null> {
    return this.database
      .collection<PracticeQuizDocument>("practiceQuizzes")
      .findOne({ _id: quizId });
  }

  async findWithQuestions(quizId: ObjectId): Promise<PracticeQuiz | null> {
    const quiz = await this.database
      .collection<PracticeQuizDocument>("practiceQuizzes")
      .findOne({ _id: quizId });
    if (!quiz) return null;
    const course = await this.database
      .collection<{ _id: ObjectId; name: string }>("courses")
      .findOne({ _id: quiz.courseId }, { projection: { name: 1 } });
    const questionDocs = await this.database
      .collection<PracticeQuestionDocument>("practiceQuizQuestions")
      .find({ quizId }, { sort: { position: 1, _id: 1 } })
      .toArray();
    const optionDocs = questionDocs.length
      ? await this.database
          .collection<PracticeOptionDocument>("practiceQuizOptions")
          .find(
            { questionId: { $in: questionDocs.map((question) => question._id) } },
            { sort: { position: 1, _id: 1 } },
          )
          .toArray()
      : [];
    const optionsByQuestion = new Map<string, PracticeOptionDocument[]>();
    for (const option of optionDocs) {
      const key = option.questionId.toHexString();
      optionsByQuestion.set(key, [...(optionsByQuestion.get(key) ?? []), option]);
    }
    const questions = questionDocs.map((question) => ({
      id: question._id.toHexString(),
      prompt: question.prompt,
      explanation: question.explanation,
      points: question.points,
      position: question.position,
      options: (optionsByQuestion.get(question._id.toHexString()) ?? []).map((option) => ({
        id: option._id.toHexString(),
        content: option.content,
        position: option.position,
        is_correct: option.isCorrect,
      })),
    }));
    return toPracticeQuiz(
      {
        ...quiz,
        courseName: course?.name ?? "",
        questionCount: questions.length,
        maxScore: questions.reduce((sum, question) => sum + question.points, 0),
        attemptCount: 0,
        bestScore: null,
      },
      questions,
    );
  }

  async create(
    quiz: PracticeQuizDocument,
    questions: PracticeWriteInput["questions"],
    actor: Actor,
  ) {
    await this.transaction(async (session) => {
      await this.database
        .collection<PracticeQuizDocument>("practiceQuizzes")
        .insertOne(quiz, { session });
      await this.insertQuestions(quiz, questions, session);
      await this.recordAudit(
        actor,
        quiz.kind === "exam" ? "online_exam.created" : "practice_quiz.created",
        quiz.kind === "exam" ? "online_exam" : "practice_quiz",
        quiz._id,
        session,
      );
    });
  }

  async updateDraft(
    quizId: ObjectId,
    input: PracticeWriteInput,
    actor: Actor,
    now: Date,
  ): Promise<void> {
    await this.transaction(async (session) => {
      const collection = this.database.collection<PracticeQuizDocument>("practiceQuizzes");
      const current = await collection.findOne({ _id: quizId }, { session });
      if (!current) throw new PracticeNotFoundError();
      if (current.status !== "draft") throw new PracticeLockedError();
      await collection.updateOne(
        { _id: quizId, status: "draft" },
        {
          $set: {
            materialId: input.material_id ? new ObjectId(input.material_id) : null,
            title: input.title.trim(),
            instructions: input.instructions.trim(),
            position: input.position,
            maxAttempts: input.max_attempts,
            updatedAt: now,
          },
        },
        { session },
      );
      await this.deleteQuestions(quizId, session);
      const next = { ...current, courseId: new ObjectId(input.course_id) };
      await this.insertQuestions(next, input.questions, session);
      await this.recordAudit(actor, "practice_quiz.updated", "practice_quiz", quizId, session);
    });
  }

  async publish(quizId: ObjectId, actor: Actor, now: Date): Promise<void> {
    await this.transaction(async (session) => {
      const quiz = await this.database
        .collection<PracticeQuizDocument>("practiceQuizzes")
        .findOne({ _id: quizId }, { session });
      if (!quiz) throw new PracticeNotFoundError();
      if (quiz.status !== "draft") throw new PracticeLockedError();
      const questionCount = await this.database
        .collection<PracticeQuestionDocument>("practiceQuizQuestions")
        .countDocuments({ quizId }, { session, limit: 1 });
      if (questionCount === 0) throw new PracticeLockedError();
      const result = await this.database
        .collection<PracticeQuizDocument>("practiceQuizzes")
        .updateOne(
          { _id: quizId, status: "draft" },
          { $set: { status: "published", publishedAt: now, updatedAt: now } },
          { session },
        );
      if (!result.modifiedCount) throw new PracticeLockedError();
      await this.recordAudit(
        actor,
        "practice_quiz.published",
        "practice_quiz",
        quizId,
        session,
      );
    });
  }

  async requireMaterial(courseId: ObjectId, materialId: ObjectId): Promise<void> {
    if (!(await this.materialExists(courseId, materialId)))
      throw new PracticeMaterialInvalidError();
  }

  async insertQuestions(
    quiz: Pick<PracticeQuizDocument, "_id" | "courseId">,
    inputs: PracticeWriteInput["questions"],
    session: ClientSession,
  ): Promise<void> {
    const questions = inputs.map(
      (input, index) =>
        ({
          _id: new ObjectId(),
          quizId: quiz._id,
          courseId: quiz.courseId,
          prompt: input.prompt.trim(),
          explanation: input.explanation.trim(),
          points: input.points,
          position: index + 1,
          createdAt: new Date(),
        }) satisfies PracticeQuestionDocument,
    );
    if (questions.length) {
      await this.database
        .collection<PracticeQuestionDocument>("practiceQuizQuestions")
        .insertMany(questions, { session });
      const options = inputs.flatMap((input, questionIndex) =>
        input.options.map(
          (option, optionIndex) =>
            ({
              _id: new ObjectId(),
              questionId: questions[questionIndex]!._id,
              content: option.content.trim(),
              isCorrect: option.is_correct,
              position: optionIndex + 1,
            }) satisfies PracticeOptionDocument,
        ),
      );
      if (options.length) {
        await this.database
          .collection<PracticeOptionDocument>("practiceQuizOptions")
          .insertMany(options, { session });
      }
    }
  }

  async deleteQuestions(quizId: ObjectId, session: ClientSession): Promise<void> {
    const questions = await this.database
      .collection<PracticeQuestionDocument>("practiceQuizQuestions")
      .find({ quizId }, { projection: { _id: 1 }, session })
      .toArray();
    const ids = questions.map((question) => question._id);
    if (ids.length) {
      await this.database
        .collection<PracticeOptionDocument>("practiceQuizOptions")
        .deleteMany({ questionId: { $in: ids } }, { session });
    }
    await this.database
      .collection<PracticeQuestionDocument>("practiceQuizQuestions")
      .deleteMany({ quizId }, { session });
  }

  private async transaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = this.database.client.startSession();
    try {
      return (await session.withTransaction(() => operation(session))) as T;
    } finally {
      await session.endSession();
    }
  }

  async recordAudit(
    actor: Actor,
    action: string,
    entityType: string,
    entityId: ObjectId,
    session: ClientSession,
  ): Promise<void> {
    await this.database.collection("auditLogs").insertOne(
      {
        _id: new ObjectId(),
        actorId: new ObjectId(actor.id),
        action,
        entityType,
        entityId,
        createdAt: new Date(),
      },
      { session },
    );
  }
}

export function toPracticeQuiz(
  row: WithId<PracticeQuizAggregate>,
  questions: PracticeQuestion[],
): PracticeQuiz {
  return {
    id: row._id.toHexString(),
    course_id: row.courseId.toHexString(),
    course_name: row.courseName,
    material_id: row.materialId?.toHexString() ?? null,
    author_id: row.authorId.toHexString(),
    title: row.title,
    instructions: row.instructions,
    position: row.position,
    max_attempts: row.maxAttempts,
    status: row.status,
    published_at: row.publishedAt?.toISOString() ?? null,
    question_count: row.questionCount,
    max_score: row.maxScore,
    attempt_count: row.attemptCount,
    ...(row.bestScore !== null && row.bestScore !== undefined
      ? { best_score: row.bestScore }
      : {}),
    questions,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}
