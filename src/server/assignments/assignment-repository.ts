import "server-only";

import {
  Binary,
  ObjectId,
  type ClientSession,
  type Db,
  type Document,
  type WithId,
} from "mongodb";

import type { Actor } from "@/server/auth/get-actor";
import type {
  AssignmentListQuery,
  SubmissionListQuery,
} from "@/features/assignments/schemas/assignment-schemas";
import { getMongoDatabase } from "@/server/database/mongo";
import {
  AssignmentNotFoundError,
  AssignmentLockedError,
  SubmissionConflictError,
  SubmissionStateError,
} from "@/server/assignments/assignment-errors";
import type {
  AssignmentRecord,
  AssignmentSubmission,
} from "@/features/assignments/types/assignment";
import { decodeRubric, decodeRubricScores } from "@/server/assignments/assignment-rubric";

export type AssignmentDocument = {
  _id: ObjectId;
  courseId: ObjectId;
  authorId: ObjectId;
  title: string;
  instructions: string;
  dueAt: Date;
  maxScore: number;
  rubricJson?: string | null;
  status: "draft" | "published" | "closed";
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type SubmissionDocument = {
  _id: ObjectId;
  assignmentId: ObjectId;
  studentId: ObjectId;
  content: string;
  attachmentUrl: string;
  fileAttachment?: SubmissionFileReference;
  status: "submitted" | "graded" | "returned";
  score: number | null;
  feedback: string;
  rubricScoresJson?: string | null;
  submittedAt: Date;
  gradedAt: Date | null;
  gradedBy: ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
};

export type SubmissionFileReference = {
  attachmentId: ObjectId;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  checksumSha256: string;
};

export type SubmissionAttachmentDocument = SubmissionFileReference & {
  _id: ObjectId;
  submissionId: ObjectId;
  assignmentId: ObjectId;
  studentId: ObjectId;
  fileData: Buffer | Binary;
  createdAt: Date;
};

export type SubmissionAttachmentDownload = {
  assignmentId: ObjectId;
  studentId: ObjectId;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  data: Buffer;
};

type MembershipDocument = { courseId: ObjectId; teacherId?: ObjectId; studentId?: ObjectId };
type CourseDocument = { _id: ObjectId; name: string };
type AssignmentAggregate = AssignmentDocument & {
  courseName: string;
  submission?: WithId<SubmissionDocument> & { studentName?: string; identifier?: string };
};
type SubmissionAggregate = SubmissionDocument & { studentName: string; identifier: string };

export class AssignmentRepository {
  constructor(private readonly database: Db) {}

  static async connect(): Promise<AssignmentRepository> {
    return new AssignmentRepository(await getMongoDatabase());
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.database
        .collection<AssignmentDocument>("assignments")
        .createIndex(
          { courseId: 1, status: 1, dueAt: 1, createdAt: -1 },
          { name: "assignments_course_status_due_idx" },
        ),
      this.database
        .collection<SubmissionDocument>("assignmentSubmissions")
        .createIndex(
          { assignmentId: 1, studentId: 1 },
          { unique: true, name: "assignment_submission_student_uidx" },
        ),
      this.database
        .collection<SubmissionDocument>("assignmentSubmissions")
        .createIndex(
          { assignmentId: 1, status: 1, submittedAt: -1 },
          { name: "assignment_submissions_status_idx" },
        ),
      this.database
        .collection<SubmissionAttachmentDocument>("assignmentSubmissionAttachments")
        .createIndex(
          { submissionId: 1 },
          { unique: true, name: "assignment_submission_attachment_uidx" },
        ),
    ]);
  }

  async courseExists(courseId: ObjectId): Promise<boolean> {
    return (
      (await this.database
        .collection<CourseDocument>("courses")
        .countDocuments({ _id: courseId }, { limit: 1 })) > 0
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
        .collection<MembershipDocument>(collectionName)
        .findOne({ courseId, [memberField]: actorId }, { projection: { _id: 1 } }),
    );
  }

  async list(
    query: AssignmentListQuery,
    actor: Actor,
  ): Promise<{ assignments: AssignmentRecord[]; total: number }> {
    const match: Document = {};
    if (query.course_id) match.courseId = new ObjectId(query.course_id);
    if (query.status) match.status = query.status;
    if (query.search) {
      const search = new RegExp(escapeRegularExpression(query.search), "i");
      match.$or = [{ title: search }, { instructions: search }];
    }

    if (actor.role === "teacher") {
      const memberships = await this.database
        .collection<MembershipDocument>("courseTeachers")
        .find({ teacherId: new ObjectId(actor.id) }, { projection: { courseId: 1 } })
        .toArray();
      const assignedIds = memberships.map(({ courseId }) => courseId);
      match.courseId = query.course_id
        ? { $in: assignedIds.filter((id) => id.equals(new ObjectId(query.course_id!))) }
        : { $in: assignedIds };
    } else if (actor.role === "student") {
      const memberships = await this.database
        .collection<MembershipDocument>("courseStudents")
        .find({ studentId: new ObjectId(actor.id) }, { projection: { courseId: 1 } })
        .toArray();
      const enrolledIds = memberships.map(({ courseId }) => courseId);
      match.courseId = query.course_id
        ? { $in: enrolledIds.filter((id) => id.equals(new ObjectId(query.course_id!))) }
        : { $in: enrolledIds };
      match.status = query.status ?? { $in: ["published", "closed"] };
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
    ];
    if (actor.role === "student") {
      pipeline.push(
        {
          $lookup: {
            from: "assignmentSubmissions",
            let: { assignmentId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$assignmentId", "$$assignmentId"] },
                      { $eq: ["$studentId", new ObjectId(actor.id)] },
                    ],
                  },
                },
              },
              { $limit: 1 },
            ],
            as: "submission",
          },
        },
        { $unwind: { path: "$submission", preserveNullAndEmptyArrays: true } },
      );
    }
    pipeline.push(
      { $sort: { "course.name": 1, dueAt: 1, createdAt: -1 } },
      {
        $facet: {
          records: [
            { $skip: (query.page - 1) * query.per_page },
            { $limit: query.per_page },
            { $set: { courseName: "$course.name" } },
            { $project: { course: 0 } },
          ],
          count: [{ $count: "total" }],
        },
      },
    );

    const [result] = await this.database
      .collection<AssignmentDocument>("assignments")
      .aggregate<{ records: AssignmentAggregate[]; count: { total: number }[] }>(pipeline)
      .toArray();
    return {
      assignments: (result?.records ?? []).map((record) => assignmentRecord(record)),
      total: result?.count[0]?.total ?? 0,
    };
  }

  async find(assignmentId: ObjectId): Promise<AssignmentDocument | null> {
    return this.database
      .collection<AssignmentDocument>("assignments")
      .findOne({ _id: assignmentId });
  }

  async findWithCourse(
    assignmentId: ObjectId,
  ): Promise<(AssignmentDocument & { courseName: string }) | null> {
    const assignment = await this.database
      .collection<AssignmentDocument>("assignments")
      .findOne({ _id: assignmentId });
    if (!assignment) return null;
    const course = await this.database
      .collection<CourseDocument>("courses")
      .findOne({ _id: assignment.courseId }, { projection: { name: 1 } });
    return { ...assignment, courseName: course?.name ?? "" };
  }

  async create(assignment: AssignmentDocument, actor: Actor): Promise<void> {
    await this.transaction(async (session) => {
      await this.database
        .collection<AssignmentDocument>("assignments")
        .insertOne(assignment, { session });
      await this.recordAudit(
        actor,
        "assignment.created",
        "assignment",
        assignment._id,
        session,
      );
    });
  }

  async updateDraft(
    assignmentId: ObjectId,
    input: Pick<
      AssignmentDocument,
      "title" | "instructions" | "dueAt" | "maxScore" | "rubricJson"
    >,
    actor: Actor,
    now: Date,
  ): Promise<AssignmentDocument> {
    return this.transaction(async (session) => {
      const result = await this.database
        .collection<AssignmentDocument>("assignments")
        .findOneAndUpdate(
          { _id: assignmentId, status: "draft" },
          { $set: { ...input, updatedAt: now } },
          { returnDocument: "after", session },
        );
      if (!result) await this.throwAssignmentState(assignmentId, session);
      await this.recordAudit(actor, "assignment.updated", "assignment", assignmentId, session);
      return result as AssignmentDocument;
    });
  }

  async publish(assignmentId: ObjectId, actor: Actor, now: Date): Promise<void> {
    await this.transaction(async (session) => {
      const result = await this.database
        .collection<AssignmentDocument>("assignments")
        .updateOne(
          { _id: assignmentId, status: "draft" },
          { $set: { status: "published", publishedAt: now, updatedAt: now } },
          { session },
        );
      if (!result.matchedCount) await this.throwAssignmentState(assignmentId, session);
      await this.recordAudit(
        actor,
        "assignment.published",
        "assignment",
        assignmentId,
        session,
      );
    });
  }

  async submit(
    submission: SubmissionDocument,
    attachment?: SubmissionAttachmentDocument,
  ): Promise<void> {
    try {
      await this.transaction(async (session) => {
        const collection =
          this.database.collection<SubmissionDocument>("assignmentSubmissions");
        const attachmentCollection = this.database.collection<SubmissionAttachmentDocument>(
          "assignmentSubmissionAttachments",
        );
        const existing = await collection.findOne(
          { assignmentId: submission.assignmentId, studentId: submission.studentId },
          { session },
        );
        if (existing) {
          if (existing.status !== "returned") {
            if (sameSubmissionContent(existing, submission)) return;
            throw new SubmissionConflictError();
          }
          if (attachment && existing.fileAttachment?.attachmentId) {
            await attachmentCollection.deleteOne(
              { _id: existing.fileAttachment.attachmentId, submissionId: existing._id },
              { session },
            );
          }
          if (attachment) await attachmentCollection.insertOne(attachment, { session });
          const updated = await collection.updateOne(
            { _id: existing._id, status: "returned" },
            {
              $set: {
                content: submission.content,
                attachmentUrl: submission.attachmentUrl,
                ...(attachment ? { fileAttachment: submission.fileAttachment } : {}),
                status: "submitted",
                score: null,
                feedback: "",
                rubricScoresJson: null,
                submittedAt: submission.submittedAt,
                gradedAt: null,
                gradedBy: null,
                updatedAt: submission.submittedAt,
              },
            },
            { session },
          );
          if (!updated.modifiedCount) throw new SubmissionConflictError();
          return;
        }
        if (attachment) await attachmentCollection.insertOne(attachment, { session });
        await collection.insertOne(submission, { session });
      });
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      const existing = await this.database
        .collection<SubmissionDocument>("assignmentSubmissions")
        .findOne({
          assignmentId: submission.assignmentId,
          studentId: submission.studentId,
        });
      if (!existing || !sameSubmissionContent(existing, submission))
        throw new SubmissionConflictError();
    }
  }

  async listSubmissions(
    assignmentId: ObjectId,
    query: SubmissionListQuery,
  ): Promise<{ submissions: AssignmentSubmission[]; total: number }> {
    const match: Document = {
      assignmentId,
      ...(query.submission_id ? { _id: new ObjectId(query.submission_id) } : {}),
    };
    const pipeline: Document[] = [
      { $match: match },
      {
        $lookup: {
          from: "user",
          localField: "studentId",
          foreignField: "_id",
          as: "student",
        },
      },
      { $unwind: "$student" },
    ];
    if (query.search) {
      const search = new RegExp(escapeRegularExpression(query.search), "i");
      pipeline.push({
        $match: { $or: [{ "student.name": search }, { "student.username": search }] },
      });
    }
    pipeline.push(
      { $sort: { "student.name": 1, submittedAt: -1 } },
      {
        $facet: {
          records: [
            { $skip: (query.page - 1) * query.per_page },
            { $limit: query.per_page },
            { $set: { studentName: "$student.name", identifier: "$student.username" } },
            { $project: { student: 0 } },
          ],
          count: [{ $count: "total" }],
        },
      },
    );
    const [result] = await this.database
      .collection<SubmissionDocument>("assignmentSubmissions")
      .aggregate<{ records: SubmissionAggregate[]; count: { total: number }[] }>(pipeline)
      .toArray();
    return {
      submissions: (result?.records ?? []).map(submissionRecord),
      total: result?.count[0]?.total ?? 0,
    };
  }

  async findSubmission(submissionId: ObjectId): Promise<SubmissionDocument | null> {
    return this.database
      .collection<SubmissionDocument>("assignmentSubmissions")
      .findOne({ _id: submissionId });
  }

  async findSubmissionAttachment(
    submissionId: ObjectId,
  ): Promise<SubmissionAttachmentDownload | null> {
    const submission = await this.database
      .collection<SubmissionDocument>("assignmentSubmissions")
      .findOne<
        Pick<SubmissionDocument, "_id" | "assignmentId" | "studentId" | "fileAttachment">
      >(
        { _id: submissionId },
        { projection: { assignmentId: 1, studentId: 1, fileAttachment: 1 } },
      );
    const reference = submission?.fileAttachment;
    if (!submission || !reference) return null;

    const attachment = await this.database
      .collection<SubmissionAttachmentDocument>("assignmentSubmissionAttachments")
      .findOne({
        _id: reference.attachmentId,
        submissionId: submission._id,
        assignmentId: submission.assignmentId,
        studentId: submission.studentId,
      });
    if (!attachment) return null;

    return {
      assignmentId: attachment.assignmentId,
      studentId: attachment.studentId,
      fileName: attachment.fileName,
      contentType: attachment.contentType,
      sizeBytes: attachment.sizeBytes,
      data: Buffer.isBuffer(attachment.fileData)
        ? attachment.fileData
        : Buffer.from(attachment.fileData.value()),
    };
  }

  async grade(
    submissionId: ObjectId,
    actor: Actor,
    score: number,
    feedback: string,
    rubricScoresJson: string | null,
    now: Date,
  ): Promise<void> {
    await this.transaction(async (session) => {
      const result = await this.database
        .collection<SubmissionDocument>("assignmentSubmissions")
        .updateOne(
          { _id: submissionId, status: { $in: ["submitted", "graded"] } },
          {
            $set: {
              status: "graded",
              score,
              feedback,
              rubricScoresJson,
              gradedAt: now,
              gradedBy: new ObjectId(actor.id),
              updatedAt: now,
            },
          },
          { session },
        );
      if (!result.matchedCount) throw new SubmissionStateError();
      await this.recordAudit(
        actor,
        "assignment.graded",
        "assignment_submission",
        submissionId,
        session,
        { score },
      );
    });
  }

  async returnForRevision(
    submissionId: ObjectId,
    actor: Actor,
    feedback: string,
    now: Date,
  ): Promise<void> {
    await this.transaction(async (session) => {
      const result = await this.database
        .collection<SubmissionDocument>("assignmentSubmissions")
        .updateOne(
          { _id: submissionId, status: "submitted" },
          {
            $set: {
              status: "returned",
              score: null,
              feedback,
              rubricScoresJson: null,
              gradedAt: null,
              gradedBy: null,
              updatedAt: now,
            },
          },
          { session },
        );
      if (!result.matchedCount) throw new SubmissionStateError();
      await this.recordAudit(
        actor,
        "assignment.returned",
        "assignment_submission",
        submissionId,
        session,
      );
    });
  }

  private async throwAssignmentState(
    assignmentId: ObjectId,
    session: ClientSession,
  ): Promise<never> {
    const exists = await this.database
      .collection<AssignmentDocument>("assignments")
      .countDocuments({ _id: assignmentId }, { session, limit: 1 });
    if (!exists) throw new AssignmentNotFoundError();
    throw new AssignmentLockedError();
  }

  private async transaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = this.database.client.startSession();
    try {
      return (await session.withTransaction(() => operation(session))) as T;
    } finally {
      await session.endSession();
    }
  }

  private async recordAudit(
    actor: Actor,
    action: string,
    entityType: string,
    entityId: ObjectId,
    session: ClientSession,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.database.collection<Document>("auditLogs").insertOne(
      {
        _id: new ObjectId(),
        actorId: new ObjectId(actor.id),
        action,
        entityType,
        entityId,
        ...(metadata ? { metadata } : {}),
        createdAt: new Date(),
      },
      { session },
    );
  }
}

function assignmentRecord(document: WithId<AssignmentAggregate>): AssignmentRecord {
  const { _id, courseId, authorId, courseName, submission, ...fields } = document;
  return {
    id: _id.toHexString(),
    course_id: courseId.toHexString(),
    course_name: courseName,
    author_id: authorId.toHexString(),
    title: fields.title,
    instructions: fields.instructions,
    due_at: fields.dueAt.toISOString(),
    max_score: fields.maxScore,
    ...(decodeRubric(fields.rubricJson).length
      ? { rubric: decodeRubric(fields.rubricJson) }
      : {}),
    status: fields.status,
    published_at: fields.publishedAt?.toISOString() ?? null,
    ...(submission ? { submission: submissionRecord(submission) } : {}),
    created_at: fields.createdAt.toISOString(),
    updated_at: fields.updatedAt.toISOString(),
  };
}

function submissionRecord(
  document: WithId<SubmissionDocument> & { studentName?: string; identifier?: string },
): AssignmentSubmission {
  return {
    id: document._id.toHexString(),
    assignment_id: document.assignmentId.toHexString(),
    student_id: document.studentId.toHexString(),
    ...(document.studentName ? { student_name: document.studentName } : {}),
    ...(document.identifier ? { identifier: document.identifier } : {}),
    content: document.content,
    attachment_url: document.attachmentUrl ?? "",
    ...(document.fileAttachment
      ? {
          file_attachment: {
            file_name: document.fileAttachment.fileName,
            content_type: document.fileAttachment.contentType,
            size_bytes: document.fileAttachment.sizeBytes,
            download_url: `/api/assignments/submissions/${document._id.toHexString()}/attachment`,
          },
        }
      : {}),
    status: document.status,
    score: document.score,
    feedback: document.feedback ?? "",
    ...(decodeRubricScores(document.rubricScoresJson).length
      ? { rubric_scores: decodeRubricScores(document.rubricScoresJson) }
      : {}),
    submitted_at: document.submittedAt.toISOString(),
    graded_at: document.gradedAt?.toISOString() ?? null,
  };
}

function sameSubmissionContent(
  existing: SubmissionDocument,
  incoming: SubmissionDocument,
): boolean {
  return (
    existing.content === incoming.content &&
    existing.attachmentUrl === incoming.attachmentUrl &&
    existing.fileAttachment?.fileName === incoming.fileAttachment?.fileName &&
    existing.fileAttachment?.checksumSha256 === incoming.fileAttachment?.checksumSha256
  );
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

function escapeRegularExpression(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
