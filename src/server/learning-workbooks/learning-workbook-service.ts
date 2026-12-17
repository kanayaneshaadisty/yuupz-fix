import "server-only";

import { ObjectId, type ClientSession, type Document, type Db } from "mongodb";

import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";
import { buildLearningWorkbook } from "@/features/learning-workbooks/lib/build-learning-workbook";
import {
  LearningWorkbookParseError,
  parseLearningWorkbook,
} from "@/features/learning-workbooks/lib/parse-learning-workbook";
import type {
  LearningWorkbookExport,
  LearningWorkbookImportSummary,
  ParsedLearningWorkbook,
  WorkbookMaterialRow,
  WorkbookQuizRow,
} from "@/features/learning-workbooks/types/learning-workbook";
import type { AssignmentDocument } from "@/server/assignments/assignment-repository";
import type { MaterialDocument } from "@/server/materials/material-repository";
import type {
  PracticeOptionDocument,
  PracticeQuestionDocument,
  PracticeQuizDocument,
} from "@/server/practice/practice-repository";

const TEACHING_ROLES = new Set<Actor["role"]>(["teacher"]);

export class LearningWorkbookServiceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "LearningWorkbookServiceError";
  }
}

export class LearningWorkbookService {
  constructor(private readonly database: Db) {}

  static async connect(): Promise<LearningWorkbookService> {
    return new LearningWorkbookService(await getMongoDatabase());
  }

  async template(actor: Actor): Promise<Buffer> {
    this.requireTeachingRole(actor);
    return buildLearningWorkbook(emptyExport());
  }

  async export(actor: Actor, courseIdValue: string): Promise<Buffer> {
    const courseId = parseObjectId(courseIdValue);
    const course = await this.requireCourseManager(actor, courseId);
    const [materials, assignments, quizzes] = await Promise.all([
      this.database
        .collection<MaterialDocument>("courseMaterials")
        .find({ courseId })
        .sort({ position: 1, createdAt: 1, _id: 1 })
        .toArray(),
      this.database
        .collection<AssignmentDocument>("assignments")
        .find({ courseId })
        .sort({ dueAt: 1, createdAt: 1, _id: 1 })
        .toArray(),
      this.database
        .collection<PracticeQuizDocument>("practiceQuizzes")
        .find({ courseId, status: { $ne: "archived" } })
        .sort({ position: 1, createdAt: 1, _id: 1 })
        .toArray(),
    ]);

    const materialNames = new Map<string, string>(
      materials.map((material) => [material._id.toHexString(), material.title]),
    );
    const quizIds = quizzes.map((quiz) => quiz._id);
    const questions = quizIds.length
      ? await this.database
          .collection<PracticeQuestionDocument>("practiceQuizQuestions")
          .find({ quizId: { $in: quizIds } })
          .sort({ position: 1, _id: 1 })
          .toArray()
      : [];
    const questionIds = questions.map((question) => question._id);
    const options = questionIds.length
      ? await this.database
          .collection<PracticeOptionDocument>("practiceQuizOptions")
          .find({ questionId: { $in: questionIds } })
          .sort({ position: 1, _id: 1 })
          .toArray()
      : [];

    const optionsByQuestion = groupBy(options, (option) => option.questionId.toHexString());
    const questionsByQuiz = groupBy(questions, (question) => question.quizId.toHexString());
    const exportRows: LearningWorkbookExport = {
      materials: materials.map((material) => ({
        title: material.title,
        description: material.description,
        content: material.content,
        position: material.position,
        estimatedMinutes: material.estimatedMinutes ?? 5,
      })),
      assignments: assignments.map((assignment) => ({
        title: assignment.title,
        instructions: assignment.instructions,
        dueAt: assignment.dueAt,
        maxScore: assignment.maxScore,
        rubricJson: assignment.rubricJson ?? null,
      })),
      quizzes: quizzes.map((quiz) => ({
        title: quiz.title,
        instructions: quiz.instructions,
        maxAttempts: quiz.maxAttempts,
        position: quiz.position,
        materialTitle: quiz.materialId
          ? (materialNames.get(quiz.materialId.toHexString()) ?? "")
          : "",
        questions: (questionsByQuiz.get(quiz._id.toHexString()) ?? []).map((question) => {
          const questionOptions = optionsByQuestion.get(question._id.toHexString()) ?? [];
          return {
            prompt: question.prompt,
            points: question.points,
            options: questionOptions.map((option) => option.content),
            correctOption: questionOptions.findIndex((option) => option.isCorrect),
            explanation: question.explanation,
          };
        }),
      })),
    };
    return buildLearningWorkbook(exportRows, course.name);
  }

  async import(
    actor: Actor,
    courseIdValue: string,
    data: Buffer,
  ): Promise<LearningWorkbookImportSummary> {
    this.requireTeachingRole(actor);
    const courseId = parseObjectId(courseIdValue);
    const now = new Date();
    let workbook: ParsedLearningWorkbook;
    try {
      workbook = await parseLearningWorkbook(data, now);
    } catch (error) {
      if (error instanceof LearningWorkbookParseError) {
        throw new LearningWorkbookServiceError(422, "LEARNING_WORKBOOK_INVALID", error.message);
      }
      throw error;
    }

    const actorId = parseObjectId(actor.id);
    const summary: LearningWorkbookImportSummary = {
      materials: workbook.materials.length,
      assignments: workbook.assignments.length,
      quizzes: workbook.quizzes.length,
    };
    const session = this.database.client.startSession();
    try {
      await session.withTransaction(async () => {
        await this.requireCourseManager(actor, courseId, session);
        const materials = this.database.collection<MaterialDocument>("courseMaterials");
        const assignments = this.database.collection<AssignmentDocument>("assignments");
        const practiceQuizzes =
          this.database.collection<PracticeQuizDocument>("practiceQuizzes");

        const existingMaterials = await materials
          .find({ courseId }, { session, projection: { _id: 1, title: 1 } })
          .toArray();
        const existingAssignments = await assignments
          .find({ courseId }, { session, projection: { title: 1 } })
          .toArray();
        const existingQuizzes = await practiceQuizzes
          .find({ courseId }, { session, projection: { title: 1 } })
          .toArray();

        const materialIdsByTitle = new Map(
          existingMaterials.map((material) => [titleKey(material.title), material._id]),
        );
        const materialTitleKeys = new Set(materialIdsByTitle.keys());
        assertUniqueTitles(
          workbook.materials.map((item) => item.title),
          materialTitleKeys,
          "materi",
        );
        const assignmentTitleKeys = new Set(
          existingAssignments.map((item) => titleKey(item.title)),
        );
        assertUniqueTitles(
          workbook.assignments.map((item) => item.title),
          assignmentTitleKeys,
          "tugas",
        );
        const quizTitleKeys = new Set(existingQuizzes.map((item) => titleKey(item.title)));
        assertUniqueTitles(
          workbook.quizzes.map((item) => item.title),
          quizTitleKeys,
          "kuis",
        );

        const newMaterials = workbook.materials.map((item) =>
          makeMaterial(item, courseId, actorId, now),
        );
        for (let index = 0; index < workbook.materials.length; index += 1) {
          materialIdsByTitle.set(
            titleKey(workbook.materials[index]!.title),
            newMaterials[index]!._id,
          );
        }

        for (const quiz of workbook.quizzes) {
          if (quiz.materialTitle && !materialIdsByTitle.has(titleKey(quiz.materialTitle))) {
            throw new LearningWorkbookServiceError(
              422,
              "LEARNING_WORKBOOK_INVALID_REFERENCE",
              `Materi terkait “${quiz.materialTitle}” pada kuis “${quiz.title}” tidak ditemukan di course ini.`,
            );
          }
        }

        if (newMaterials.length) {
          await materials.insertMany(newMaterials, { session, ordered: true });
        }

        const newAssignments = workbook.assignments.map((item) => ({
          _id: new ObjectId(),
          courseId,
          authorId: actorId,
          title: item.title,
          instructions: item.instructions,
          dueAt: item.dueAt,
          maxScore: item.maxScore,
          ...(item.rubricJson ? { rubricJson: item.rubricJson } : {}),
          status: "draft" as const,
          publishedAt: null,
          createdAt: now,
          updatedAt: now,
        }));
        if (newAssignments.length)
          await assignments.insertMany(newAssignments, { session, ordered: true });

        for (const quiz of workbook.quizzes) {
          await insertQuiz(
            quiz,
            courseId,
            actorId,
            materialIdsByTitle,
            now,
            session,
            this.database,
          );
        }

        await this.database.collection<Document>("auditLogs").insertOne(
          {
            _id: new ObjectId(),
            actorId,
            action: "learning_workbook.imported",
            entityType: "course",
            entityId: courseId,
            metadata: summary,
            createdAt: now,
          },
          { session },
        );
      });
      return summary;
    } catch (error) {
      if (error instanceof LearningWorkbookServiceError) throw error;
      if (isDuplicateKeyError(error)) {
        throw new LearningWorkbookServiceError(
          409,
          "LEARNING_WORKBOOK_CONFLICT",
          "Data workbook bertabrakan dengan data course yang baru saja dibuat. Periksa kembali judulnya.",
        );
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  private requireTeachingRole(actor: Actor): void {
    if (!TEACHING_ROLES.has(actor.role)) {
      throw new LearningWorkbookServiceError(
        403,
        "LEARNING_WORKBOOK_DENIED",
        "Workbook pembelajaran hanya tersedia untuk guru.",
      );
    }
  }

  private async requireCourseManager(
    actor: Actor,
    courseId: ObjectId,
    session?: ClientSession,
  ): Promise<{ _id: ObjectId; name: string }> {
    this.requireTeachingRole(actor);
    const course = await this.database
      .collection<{ _id: ObjectId; name: string }>("courses")
      .findOne({ _id: courseId }, { session, projection: { name: 1 } });
    if (!course) {
      throw new LearningWorkbookServiceError(
        404,
        "COURSE_NOT_FOUND",
        "Course tidak ditemukan.",
      );
    }
    const membership = await this.database
      .collection("courseTeachers")
      .findOne(
        { courseId, teacherId: parseObjectId(actor.id) },
        { session, projection: { _id: 1 } },
      );
    if (!membership) {
      throw new LearningWorkbookServiceError(
        403,
        "COURSE_ACCESS_DENIED",
        "Course tidak tersedia untuk akun ini.",
      );
    }
    return course;
  }
}

function emptyExport(): LearningWorkbookExport {
  return { materials: [], assignments: [], quizzes: [] };
}

function parseObjectId(value: string): ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value) || !ObjectId.isValid(value)) {
    throw new LearningWorkbookServiceError(400, "ID_INVALID", "ID course tidak valid.");
  }
  return new ObjectId(value);
}

function titleKey(title: string): string {
  return title.trim().toLocaleLowerCase("id-ID");
}

function assertUniqueTitles(titles: string[], used: Set<string>, label: string): void {
  for (const title of titles) {
    const key = titleKey(title);
    if (used.has(key)) {
      throw new LearningWorkbookServiceError(
        409,
        "LEARNING_WORKBOOK_CONFLICT",
        `Judul ${label} “${title}” sudah digunakan pada course ini.`,
      );
    }
    used.add(key);
  }
}

function makeMaterial(
  item: WorkbookMaterialRow,
  courseId: ObjectId,
  actorId: ObjectId,
  now: Date,
): MaterialDocument {
  return {
    _id: new ObjectId(),
    courseId,
    authorId: actorId,
    title: item.title,
    description: item.description,
    content: item.content,
    position: item.position,
    estimatedMinutes: item.estimatedMinutes,
    status: "draft",
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

async function insertQuiz(
  quiz: WorkbookQuizRow,
  courseId: ObjectId,
  actorId: ObjectId,
  materialIdsByTitle: Map<string, ObjectId>,
  now: Date,
  session: ClientSession,
  database: Db,
): Promise<void> {
  const quizId = new ObjectId();
  const materialId = quiz.materialTitle
    ? (materialIdsByTitle.get(titleKey(quiz.materialTitle)) ?? null)
    : null;
  const quizDocument: PracticeQuizDocument = {
    _id: quizId,
    courseId,
    materialId,
    authorId: actorId,
    title: quiz.title,
    instructions: quiz.instructions,
    position: quiz.position,
    maxAttempts: quiz.maxAttempts,
    status: "draft",
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await database
    .collection<PracticeQuizDocument>("practiceQuizzes")
    .insertOne(quizDocument, { session });

  const questionDocuments: PracticeQuestionDocument[] = quiz.questions.map(
    (question, index) => ({
      _id: new ObjectId(),
      quizId,
      courseId,
      prompt: question.prompt,
      explanation: question.explanation,
      points: question.points,
      position: index + 1,
      createdAt: now,
    }),
  );
  await database
    .collection<PracticeQuestionDocument>("practiceQuizQuestions")
    .insertMany(questionDocuments, {
      session,
      ordered: true,
    });

  const optionDocuments: PracticeOptionDocument[] = quiz.questions.flatMap(
    (question, questionIndex) =>
      question.options.map((content, optionIndex) => ({
        _id: new ObjectId(),
        questionId: questionDocuments[questionIndex]!._id,
        content,
        isCorrect: optionIndex === question.correctOption,
        position: optionIndex + 1,
      })),
  );
  await database
    .collection<PracticeOptionDocument>("practiceQuizOptions")
    .insertMany(optionDocuments, {
      session,
      ordered: true,
    });
}

function groupBy<T>(items: T[], getKey: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = getKey(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}
