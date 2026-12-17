import "server-only";

import { ObjectId, type Db, type Document } from "mongodb";

import type { LearningCalendarEvent } from "@/features/learning/types/learning";

type EventRow = { _id: ObjectId; title: string; courseName: string; startsAt: Date };

export class LearningCalendarRepository {
  constructor(private readonly database: Db) {}

  async list(
    role: string,
    actorId: ObjectId,
    start: Date,
    endExclusive: Date,
  ): Promise<LearningCalendarEvent[]> {
    const courseIds = await this.visibleCourseIds(role, actorId);
    if (courseIds && courseIds.length === 0) return [];
    const scope: Document = courseIds ? { courseId: { $in: courseIds } } : {};
    const [assignments, announcements] = await Promise.all([
      this.events(
        "assignments",
        { ...scope, status: "published", dueAt: { $gte: start, $lt: endExclusive } },
        "dueAt",
      ),
      this.events(
        "courseAnnouncements",
        { ...scope, status: "published", scheduledAt: { $gte: start, $lt: endExclusive } },
        "scheduledAt",
      ),
    ]);
    const result: LearningCalendarEvent[] = [
      ...assignments.map((event) => this.map(event, "assignment_due", role)),
      ...announcements.map((event) => this.map(event, "announcement", role)),
    ];
    return result
      .sort(
        (left, right) =>
          left.starts_at.localeCompare(right.starts_at) || left.kind.localeCompare(right.kind),
      )
      .slice(0, 500);
  }

  private async visibleCourseIds(role: string, actorId: ObjectId): Promise<ObjectId[] | null> {
    if (role === "admin") return null;
    if (role === "student") {
      const rows = await this.database
        .collection("courseStudents")
        .find({ studentId: actorId }, { projection: { courseId: 1 } })
        .toArray();
      return rows.map((row) => row.courseId as ObjectId);
    }
    if (role === "teacher") {
      const rows = await this.database
        .collection("courseTeachers")
        .find({ teacherId: actorId }, { projection: { courseId: 1 } })
        .toArray();
      return rows.map((row) => row.courseId as ObjectId);
    }
    return [];
  }

  private async events(
    collectionName: "assignments" | "courseAnnouncements",
    match: Document,
    dateField: "dueAt" | "scheduledAt",
  ): Promise<EventRow[]> {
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
      { $project: { title: 1, courseName: "$course.name", startsAt: `$${dateField}` } },
      { $sort: { startsAt: 1, _id: 1 } },
      { $limit: 500 },
    ];
    return this.database.collection(collectionName).aggregate<EventRow>(pipeline).toArray();
  }

  private map(
    event: EventRow,
    kind: LearningCalendarEvent["kind"],
    role: string,
  ): LearningCalendarEvent {
    const href =
      kind === "announcement"
        ? "/announcements"
        : role === "student"
          ? "/student/assignments"
          : role === "teacher"
            ? "/assignments"
            : "/learning-calendar";
    return {
      id: event._id.toHexString(),
      kind,
      title: event.title,
      course_name: event.courseName,
      starts_at: event.startsAt.toISOString(),
      href,
    };
  }
}
