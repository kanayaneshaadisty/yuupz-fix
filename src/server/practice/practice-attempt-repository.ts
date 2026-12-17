import "server-only";

import { ObjectId, type ClientSession, type Db, type Document } from "mongodb";

import type { PracticeAttempt, PracticeQuestion } from "@/features/practice/types/practice";
import {
  PracticeAnswerInvalidError,
  PracticeAttemptsLimitError,
  PracticeAttemptClosedError,
  PracticeAttemptExpiredError,
  PracticeAttemptNotFoundError,
  PracticeNotFoundError,
} from "@/server/practice/practice-errors";
import type {
  PracticeOptionDocument,
  PracticeQuestionDocument,
  PracticeQuizDocument,
} from "@/server/practice/practice-repository";

export type PracticeAttemptDocument = Document & {
  _id: ObjectId;
  quizId: ObjectId;
  courseId: ObjectId;
  studentId: ObjectId;
  attemptNumber: number;
  status: "in_progress" | "submitted";
  score: number | null;
  maxScore: number;
  startedAt: Date;
  submittedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type PracticeAnswerDocument = Document & {
  _id: ObjectId;
  attemptId: ObjectId;
  questionId: ObjectId;
  selectedOptionId: ObjectId | null;
  isCorrect: boolean;
  pointsEarned: number;
  createdAt: Date;
};

export class PracticeAttemptRepository {
  constructor(private readonly database: Db) {}

  async startAttempt(
    quizId: ObjectId,
    studentId: ObjectId,
    now: Date,
  ): Promise<PracticeAttemptDocument> {
    try {
      return await this.transaction(async (session) => {
        const quizzes = this.database.collection<PracticeQuizDocument>("practiceQuizzes");
        const quiz = await quizzes.findOne({ _id: quizId, status: "published" }, { session });
        if (!quiz) throw new PracticeNotFoundError();

        const attempts =
          this.database.collection<PracticeAttemptDocument>("practiceQuizAttempts");
        const openAttempt = await attempts.findOne(
          { quizId, studentId, status: "in_progress" },
          { session },
        );
        if (openAttempt) return openAttempt;

        const attemptCount = await attempts.countDocuments({ quizId, studentId }, { session });
        if (attemptCount >= quiz.maxAttempts) throw new PracticeAttemptsLimitError();

        const questions = await this.database
          .collection<PracticeQuestionDocument>("practiceQuizQuestions")
          .find({ quizId }, { session, projection: { points: 1 } })
          .toArray();
        const maxScore = questions.reduce((total, question) => total + question.points, 0);
        if (!questions.length || maxScore <= 0) throw new PracticeNotFoundError();

        const attempt: PracticeAttemptDocument = {
          _id: new ObjectId(),
          quizId,
          courseId: quiz.courseId,
          studentId,
          attemptNumber: attemptCount + 1,
          status: "in_progress",
          score: null,
          maxScore,
          startedAt: now,
          submittedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        await attempts.insertOne(attempt, { session });
        return attempt;
      });
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      const attempts =
        this.database.collection<PracticeAttemptDocument>("practiceQuizAttempts");
      const openAttempt = await attempts.findOne({ quizId, studentId, status: "in_progress" });
      if (openAttempt) return openAttempt;
      const quiz = await this.database
        .collection<PracticeQuizDocument>("practiceQuizzes")
        .findOne({ _id: quizId });
      const count = await attempts.countDocuments({ quizId, studentId });
      if (quiz && count >= quiz.maxAttempts) throw new PracticeAttemptsLimitError();
      throw error;
    }
  }

  async findAttempt(
    attemptId: ObjectId,
    studentId: ObjectId,
  ): Promise<PracticeAttemptDocument | null> {
    return this.database
      .collection<PracticeAttemptDocument>("practiceQuizAttempts")
      .findOne({ _id: attemptId, studentId });
  }

  async findAttemptByQuizAndStudent(
    quizId: ObjectId,
    studentId: ObjectId,
  ): Promise<PracticeAttemptDocument | null> {
    return this.database
      .collection<PracticeAttemptDocument>("practiceQuizAttempts")
      .findOne({ quizId, studentId });
  }

  async submitAttempt(
    attemptId: ObjectId,
    studentId: ObjectId,
    selected: Map<string, string>,
    now: Date,
    expiresAt?: Date,
  ): Promise<void> {
    await this.transaction(async (session) => {
      const attempts =
        this.database.collection<PracticeAttemptDocument>("practiceQuizAttempts");
      const attempt = await attempts.findOne({ _id: attemptId, studentId }, { session });
      if (!attempt) throw new PracticeAttemptNotFoundError();
      if (attempt.status === "submitted") return;
      const acceptedAt = expiresAt ? new Date() : now;
      if (expiresAt && acceptedAt >= expiresAt) throw new PracticeAttemptExpiredError();

      const quiz = await this.database
        .collection<PracticeQuizDocument>("practiceQuizzes")
        .findOne({ _id: attempt.quizId }, { session });
      if (!quiz) throw new PracticeNotFoundError();

      const questions = await this.database
        .collection<PracticeQuestionDocument>("practiceQuizQuestions")
        .find({ quizId: quiz._id }, { session, sort: { position: 1, _id: 1 } })
        .toArray();
      if (selected.size > questions.length) throw new PracticeAnswerInvalidError();

      const options = questions.length
        ? await this.database
            .collection<PracticeOptionDocument>("practiceQuizOptions")
            .find(
              { questionId: { $in: questions.map((question) => question._id) } },
              { session, sort: { position: 1, _id: 1 } },
            )
            .toArray()
        : [];
      const optionsByQuestion = new Map<string, PracticeOptionDocument[]>();
      for (const option of options) {
        const key = option.questionId.toHexString();
        optionsByQuestion.set(key, [...(optionsByQuestion.get(key) ?? []), option]);
      }

      const knownQuestions = new Set(questions.map((question) => question._id.toHexString()));
      for (const questionId of selected.keys()) {
        if (!knownQuestions.has(questionId)) throw new PracticeAnswerInvalidError();
      }

      let score = 0;
      const answers = questions.map((question) => {
        const key = question._id.toHexString();
        const selectedOptionId = selected.get(key) ?? "";
        const questionOptions = optionsByQuestion.get(key) ?? [];
        const selectedOption = selectedOptionId
          ? questionOptions.find((option) => option._id.toHexString() === selectedOptionId)
          : undefined;
        if (selectedOptionId && !selectedOption) throw new PracticeAnswerInvalidError();
        const isCorrect = selectedOption?.isCorrect === true;
        const pointsEarned = isCorrect ? question.points : 0;
        score += pointsEarned;
        return {
          _id: new ObjectId(),
          attemptId: attempt._id,
          questionId: question._id,
          selectedOptionId: selectedOption?._id ?? null,
          isCorrect,
          pointsEarned,
          createdAt: acceptedAt,
        } satisfies PracticeAnswerDocument;
      });

      if (answers.length) {
        await this.database
          .collection<PracticeAnswerDocument>("practiceQuizAnswers")
          .insertMany(answers, { session });
      }
      const updated = await attempts.updateOne(
        { _id: attempt._id, studentId, status: "in_progress" },
        {
          $set: {
            status: "submitted",
            score: roundScore(score),
            submittedAt: acceptedAt,
            updatedAt: acceptedAt,
          },
        },
        { session },
      );
      if (!updated.modifiedCount) throw new PracticeAttemptClosedError();
    });
  }

  async listAnswers(attemptId: ObjectId): Promise<PracticeAnswerDocument[]> {
    return this.database
      .collection<PracticeAnswerDocument>("practiceQuizAnswers")
      .find({ attemptId })
      .toArray();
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

export function toQuestionView(
  question: PracticeQuestion,
  includeAnswers: boolean,
): PracticeQuestion {
  return {
    id: question.id,
    prompt: question.prompt,
    points: question.points,
    position: question.position,
    ...(includeAnswers ? { explanation: question.explanation ?? "" } : {}),
    options: question.options.map((option) => ({
      id: option.id,
      content: option.content,
      position: option.position,
      ...(includeAnswers && option.is_correct !== undefined
        ? { is_correct: option.is_correct }
        : {}),
    })),
  };
}

export function toPracticeAttempt(
  attempt: PracticeAttemptDocument,
  quizTitle: string,
): PracticeAttempt {
  return {
    id: attempt._id.toHexString(),
    quiz_id: attempt.quizId.toHexString(),
    quiz_title: quizTitle,
    attempt_number: attempt.attemptNumber,
    status: attempt.status,
    score: attempt.score,
    max_score: attempt.maxScore,
    started_at: attempt.startedAt.toISOString(),
    submitted_at: attempt.submittedAt?.toISOString() ?? null,
  };
}

function roundScore(score: number): number {
  return Math.round(score * 100) / 100;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && "code" in error && error.code === 11_000
  );
}
