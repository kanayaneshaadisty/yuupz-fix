import "server-only";

import { ObjectId } from "mongodb";

import type {
  AnnouncementListQuery,
  AnnouncementWriteInput,
  LearningCalendarQuery,
} from "@/features/learning/schemas/learning-schemas";
import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";
import {
  AnnouncementRepository,
  type AnnouncementDocument,
} from "@/server/learning/announcement-repository";
import { LearningCalendarRepository } from "@/server/learning/calendar-repository";
import {
  AnnouncementNotFoundError,
  LearningServiceError,
} from "@/server/learning/learning-errors";

const ROLES = new Set(["admin", "teacher", "student"]);
const SCHOOL_ADMIN_ROLES = new Set(["admin"]);
const TEACHING_ROLES = new Set(["teacher"]);

export class LearningService {
  constructor(
    private readonly announcements: AnnouncementRepository,
    private readonly calendarRepository: LearningCalendarRepository,
  ) {}

  static async connect(): Promise<LearningService> {
    const database = await getMongoDatabase();
    return new LearningService(
      new AnnouncementRepository(database),
      new LearningCalendarRepository(database),
    );
  }

  async listAnnouncements(actor: Actor, query: AnnouncementListQuery) {
    this.requireRole(actor);
    if (query.course_id) {
      const courseId = toObjectId(query.course_id);
      if (actor.role === "student") await this.requireCourseStudent(actor, courseId);
      else if (!SCHOOL_ADMIN_ROLES.has(actor.role))
        await this.requireCourseManager(actor, courseId);
    }
    try {
      return await this.announcements.list(query, actor.role, toObjectId(actor.id), new Date());
    } catch {
      throw new LearningServiceError(
        500,
        "ANNOUNCEMENTS_READ_FAILED",
        "Gagal memuat pengumuman.",
      );
    }
  }

  async createAnnouncement(actor: Actor, input: AnnouncementWriteInput) {
    this.requireTeachingRole(actor);
    const courseId = toObjectId(input.course_id);
    if (!(await this.announcements.courseExists(courseId))) throw referenceInvalid();
    await this.requireCourseManager(actor, courseId);
    const now = new Date();
    this.validateSchedule(input.scheduled_at ? new Date(input.scheduled_at) : null, now);
    const record: AnnouncementDocument = {
      _id: new ObjectId(),
      courseId,
      authorId: toObjectId(actor.id),
      title: input.title.trim(),
      body: input.body.trim(),
      priority: input.priority,
      status: "draft",
      scheduledAt: input.scheduled_at ? new Date(input.scheduled_at) : null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.announcements.ensureIndexes();
      await this.announcements.create(record, actor);
      const result = await this.announcements.findWithCourse(record._id);
      if (!result) throw new AnnouncementNotFoundError();
      return result;
    } catch (error) {
      throw mapLearningError(error);
    }
  }

  async updateAnnouncement(
    actor: Actor,
    announcementIdValue: string,
    input: AnnouncementWriteInput,
  ) {
    this.requireTeachingRole(actor);
    const announcementId = toObjectId(announcementIdValue);
    const current = await this.announcements.find(announcementId);
    if (!current) throw new AnnouncementNotFoundError();
    if (!current.courseId.equals(toObjectId(input.course_id))) {
      throw new LearningServiceError(
        409,
        "ANNOUNCEMENT_COURSE_IMMUTABLE",
        "Course pengumuman tidak dapat dipindahkan.",
      );
    }
    await this.requireCourseManager(actor, current.courseId);
    this.validateSchedule(input.scheduled_at ? new Date(input.scheduled_at) : null, new Date());
    try {
      await this.announcements.ensureIndexes();
      await this.announcements.updateDraft(announcementId, input, actor, new Date());
      const result = await this.announcements.findWithCourse(announcementId);
      if (!result) throw new AnnouncementNotFoundError();
      return result;
    } catch (error) {
      throw mapLearningError(error);
    }
  }

  async publishAnnouncement(actor: Actor, announcementIdValue: string): Promise<void> {
    this.requireTeachingRole(actor);
    const announcementId = toObjectId(announcementIdValue);
    const announcement = await this.announcements.find(announcementId);
    if (!announcement) throw new AnnouncementNotFoundError();
    await this.requireCourseManager(actor, announcement.courseId);
    try {
      await this.announcements.ensureIndexes();
      await this.announcements.publish(announcementId, actor, new Date());
    } catch (error) {
      throw mapLearningError(error);
    }
  }

  async calendar(actor: Actor, query: LearningCalendarQuery) {
    this.requireRole(actor);
    const start = fromWibDate(query.from);
    const end = fromWibDate(query.to);
    const endExclusive = new Date(end.getTime() + 24 * 60 * 60 * 1_000);
    try {
      return await this.calendarRepository.list(
        actor.role,
        toObjectId(actor.id),
        start,
        endExclusive,
      );
    } catch {
      throw new LearningServiceError(
        500,
        "LEARNING_CALENDAR_READ_FAILED",
        "Gagal memuat kalender belajar.",
      );
    }
  }

  private async requireCourseStudent(actor: Actor, courseId: ObjectId): Promise<void> {
    if (!(await this.announcements.courseExists(courseId))) throw referenceInvalid();
    if (
      !(await this.announcements.hasCourseMembership(
        "courseStudents",
        "studentId",
        courseId,
        toObjectId(actor.id),
      ))
    ) {
      throw new LearningServiceError(
        403,
        "COURSE_ACCESS_DENIED",
        "Course tidak tersedia untuk akun ini.",
      );
    }
  }

  private async requireCourseManager(actor: Actor, courseId: ObjectId): Promise<void> {
    if (!(await this.announcements.courseExists(courseId))) throw referenceInvalid();
    if (
      !(await this.announcements.hasCourseMembership(
        "courseTeachers",
        "teacherId",
        courseId,
        toObjectId(actor.id),
      ))
    ) {
      throw new LearningServiceError(
        403,
        "COURSE_ACCESS_DENIED",
        "Course tidak tersedia untuk akun ini.",
      );
    }
  }

  private requireTeachingRole(actor: Actor): void {
    if (!TEACHING_ROLES.has(actor.role)) {
      throw new LearningServiceError(
        403,
        "ANNOUNCEMENT_WRITE_DENIED",
        "Hanya guru yang ditugaskan dapat mengelola pengumuman course.",
      );
    }
  }

  private requireRole(actor: Actor): void {
    if (!ROLES.has(actor.role)) {
      throw new LearningServiceError(
        403,
        "LEARNING_ACCESS_DENIED",
        "Fitur pembelajaran tidak tersedia untuk role ini.",
      );
    }
  }

  private validateSchedule(scheduledAt: Date | null, now: Date): void {
    if (scheduledAt && (!Number.isFinite(scheduledAt.getTime()) || scheduledAt <= now)) {
      throw new LearningServiceError(
        422,
        "ANNOUNCEMENT_SCHEDULE_INVALID",
        "Waktu pengumuman terjadwal harus berada di masa depan.",
      );
    }
  }
}

function toObjectId(value: string): ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value) || !ObjectId.isValid(value)) {
    throw new LearningServiceError(400, "INVALID_ID", "ID data tidak valid.");
  }
  return new ObjectId(value);
}

function referenceInvalid(): LearningServiceError {
  return new LearningServiceError(
    422,
    "ACADEMIC_REFERENCE_INVALID",
    "Course yang dipilih tidak tersedia.",
  );
}

function fromWibDate(value: string): Date {
  return new Date(`${value}T00:00:00.000+07:00`);
}

function mapLearningError(error: unknown): LearningServiceError {
  if (error instanceof LearningServiceError) return error;
  return new LearningServiceError(500, "ANNOUNCEMENT_FAILED", "Gagal memproses pengumuman.");
}
