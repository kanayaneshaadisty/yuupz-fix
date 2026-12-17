import "server-only";

import { ObjectId, type ClientSession, type Db, type Document, type WithId } from "mongodb";

import type {
  AnnouncementListQuery,
  AnnouncementWriteInput,
} from "@/features/learning/schemas/learning-schemas";
import type { AnnouncementRecord } from "@/features/learning/types/learning";
import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";
import {
  AnnouncementLockedError,
  AnnouncementNotFoundError,
} from "@/server/learning/learning-errors";

export type AnnouncementDocument = Document & {
  _id: ObjectId;
  courseId: ObjectId;
  authorId: ObjectId;
  title: string;
  body: string;
  priority: "normal" | "important";
  status: "draft" | "published" | "archived";
  scheduledAt: Date | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type AnnouncementAggregate = AnnouncementDocument & { courseName: string };

export class AnnouncementRepository {
  constructor(private readonly database: Db) {}

  static async connect(): Promise<AnnouncementRepository> {
    return new AnnouncementRepository(await getMongoDatabase());
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.database
        .collection<AnnouncementDocument>("courseAnnouncements")
        .createIndex(
          { courseId: 1, status: 1, scheduledAt: 1, createdAt: -1 },
          { name: "announcements_course_status_schedule_idx" },
        ),
      this.database
        .collection<AnnouncementDocument>("courseAnnouncements")
        .createIndex(
          { status: 1, scheduledAt: 1 },
          { name: "announcements_calendar_schedule_idx" },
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
    query: AnnouncementListQuery,
    role: string,
    actorId: ObjectId,
    now: Date,
  ): Promise<{ rows: AnnouncementRecord[]; total: number }> {
    const match: Document = {};
    if (query.course_id) match.courseId = new ObjectId(query.course_id);
    if (role === "student") {
      const membership = await this.database
        .collection("courseStudents")
        .find({ studentId: actorId }, { projection: { courseId: 1 } })
        .toArray();
      const ids = membership.map((item) => item.courseId as ObjectId);
      match.courseId = query.course_id
        ? { $in: ids.filter((id) => id.equals(new ObjectId(query.course_id!))) }
        : { $in: ids };
      match.status = "published";
      match.$or = [{ scheduledAt: null }, { scheduledAt: { $lte: now } }];
    } else if (role === "teacher") {
      const membership = await this.database
        .collection("courseTeachers")
        .find({ teacherId: actorId }, { projection: { courseId: 1 } })
        .toArray();
      const ids = membership.map((item) => item.courseId as ObjectId);
      match.courseId = query.course_id
        ? { $in: ids.filter((id) => id.equals(new ObjectId(query.course_id!))) }
        : { $in: ids };
      match.status = { $ne: "archived" };
    } else {
      match.status = { $ne: "archived" };
    }

    const collection = this.database.collection<AnnouncementDocument>("courseAnnouncements");
    const total = await collection.countDocuments(match);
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
        $set: {
          courseName: "$course.name",
          orderAt: { $ifNull: ["$scheduledAt", { $ifNull: ["$publishedAt", "$updatedAt"] }] },
        },
      },
      { $sort: { orderAt: -1, createdAt: -1 } },
      {
        $facet: {
          records: [
            { $skip: (query.page - 1) * query.per_page },
            { $limit: query.per_page },
            { $project: { course: 0, orderAt: 0 } },
          ],
        },
      },
    ];
    const [result] = await collection
      .aggregate<{ records: WithId<AnnouncementAggregate>[] }>(pipeline)
      .toArray();
    return { rows: (result?.records ?? []).map(announcementRecord), total };
  }

  async find(announcementId: ObjectId): Promise<AnnouncementDocument | null> {
    return this.database
      .collection<AnnouncementDocument>("courseAnnouncements")
      .findOne({ _id: announcementId });
  }

  async findWithCourse(announcementId: ObjectId): Promise<AnnouncementRecord | null> {
    const announcement = await this.database
      .collection<AnnouncementDocument>("courseAnnouncements")
      .findOne({ _id: announcementId });
    if (!announcement) return null;
    const course = await this.database
      .collection<{ _id: ObjectId; name: string }>("courses")
      .findOne({ _id: announcement.courseId }, { projection: { name: 1 } });
    return announcementRecord({ ...announcement, courseName: course?.name ?? "" });
  }

  async create(record: AnnouncementDocument, actor: Actor): Promise<void> {
    await this.transaction(async (session) => {
      await this.database
        .collection<AnnouncementDocument>("courseAnnouncements")
        .insertOne(record, { session });
      await this.recordAudit(actor, "announcement.created", record._id, session);
    });
  }

  async updateDraft(
    announcementId: ObjectId,
    input: AnnouncementWriteInput,
    actor: Actor,
    now: Date,
  ): Promise<void> {
    await this.transaction(async (session) => {
      const collection = this.database.collection<AnnouncementDocument>("courseAnnouncements");
      const current = await collection.findOne({ _id: announcementId }, { session });
      if (!current) throw new AnnouncementNotFoundError();
      if (current.status !== "draft") throw new AnnouncementLockedError();
      await collection.updateOne(
        { _id: announcementId, status: "draft" },
        {
          $set: {
            title: input.title.trim(),
            body: input.body.trim(),
            priority: input.priority,
            scheduledAt: input.scheduled_at ? new Date(input.scheduled_at) : null,
            updatedAt: now,
          },
        },
        { session },
      );
      await this.recordAudit(actor, "announcement.updated", announcementId, session);
    });
  }

  async publish(announcementId: ObjectId, actor: Actor, now: Date): Promise<void> {
    await this.transaction(async (session) => {
      const collection = this.database.collection<AnnouncementDocument>("courseAnnouncements");
      const current = await collection.findOne({ _id: announcementId }, { session });
      if (!current) throw new AnnouncementNotFoundError();
      if (current.status !== "draft") throw new AnnouncementLockedError();
      const result = await collection.updateOne(
        { _id: announcementId, status: "draft" },
        { $set: { status: "published", publishedAt: now, updatedAt: now } },
        { session },
      );
      if (!result.modifiedCount) throw new AnnouncementLockedError();
      await this.recordAudit(actor, "announcement.published", announcementId, session);
    });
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
    entityId: ObjectId,
    session: ClientSession,
  ): Promise<void> {
    await this.database.collection("auditLogs").insertOne(
      {
        _id: new ObjectId(),
        actorId: new ObjectId(actor.id),
        action,
        entityType: "course_announcement",
        entityId,
        createdAt: new Date(),
      },
      { session },
    );
  }
}

function announcementRecord(row: WithId<AnnouncementAggregate>): AnnouncementRecord {
  return {
    id: row._id.toHexString(),
    course_id: row.courseId.toHexString(),
    course_name: row.courseName,
    author_id: row.authorId.toHexString(),
    title: row.title,
    body: row.body,
    priority: row.priority,
    status: row.status,
    scheduled_at: row.scheduledAt?.toISOString() ?? null,
    published_at: row.publishedAt?.toISOString() ?? null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}
