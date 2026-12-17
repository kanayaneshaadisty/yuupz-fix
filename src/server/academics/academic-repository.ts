import "server-only";

import { ObjectId, type ClientSession, type Db, type Document } from "mongodb";

import type { CourseListQuery } from "@/features/academics/schemas/academic-schemas";
import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";

export interface AcademicYearDocument extends Document {
  _id: ObjectId;
  name: string;
  startsOn: Date;
  endsOn: Date;
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

export interface ClassGroupDocument extends Document {
  _id: ObjectId;
  academicYearId: ObjectId;
  name: string;
  gradeLevel: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SubjectDocument extends Document {
  _id: ObjectId;
  code: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CourseDocument extends Document {
  _id: ObjectId;
  academicYearId: ObjectId;
  classGroupId: ObjectId;
  subjectId: ObjectId;
  name: string;
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

interface MembershipDocument extends Document {
  _id?: ObjectId;
  courseId: ObjectId;
  teacherId?: ObjectId;
  studentId?: ObjectId;
  assignedAt?: Date;
  enrolledAt?: Date;
}

interface AcademicUserDocument extends Document {
  _id: ObjectId;
  username: string;
  name: string;
  role: string;
  status: "active" | "inactive";
}

export type CourseAggregate = {
  course: CourseDocument;
  academicYear: AcademicYearDocument;
  classGroup: ClassGroupDocument;
  subject: SubjectDocument;
};

const SUBJECT_CODE_UNIQUE = { code: 1 } as const;

export class AcademicRepository {
  constructor(private readonly database: Db) {}

  static async connect(): Promise<AcademicRepository> {
    return new AcademicRepository(await getMongoDatabase());
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.database
        .collection<AcademicYearDocument>("academicYears")
        .createIndex({ name: 1 }, { unique: true, name: "academic_year_name_uidx" }),
      this.database
        .collection<ClassGroupDocument>("classGroups")
        .createIndex(
          { academicYearId: 1, name: 1 },
          { unique: true, name: "class_group_year_name_uidx" },
        ),
      this.database
        .collection<SubjectDocument>("subjects")
        .createIndex(SUBJECT_CODE_UNIQUE, { unique: true, name: "subject_code_uidx" }),
      this.database
        .collection<SubjectDocument>("subjects")
        .createIndex({ name: 1 }, { unique: true, name: "subject_name_uidx" }),
      this.database
        .collection<CourseDocument>("courses")
        .createIndex(
          { academicYearId: 1, classGroupId: 1, subjectId: 1 },
          { unique: true, name: "course_academic_context_uidx" },
        ),
      this.database
        .collection<CourseDocument>("courses")
        .createIndex({ name: 1, subjectId: 1 }, { name: "course_search_idx" }),
      this.database
        .collection<MembershipDocument>("courseTeachers")
        .createIndex(
          { courseId: 1, teacherId: 1 },
          { unique: true, name: "course_teacher_uidx" },
        ),
      this.database
        .collection<MembershipDocument>("courseTeachers")
        .createIndex({ teacherId: 1, courseId: 1 }, { name: "teacher_courses_idx" }),
      this.database
        .collection<MembershipDocument>("courseStudents")
        .createIndex(
          { courseId: 1, studentId: 1 },
          { unique: true, name: "course_student_uidx" },
        ),
      this.database
        .collection<MembershipDocument>("courseStudents")
        .createIndex({ studentId: 1, courseId: 1 }, { name: "student_courses_idx" }),
    ]);
  }

  async transaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = this.database.client.startSession();
    let result!: T;
    try {
      await session.withTransaction(async () => {
        result = await operation(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  async listAcademicYears(): Promise<AcademicYearDocument[]> {
    return this.database
      .collection<AcademicYearDocument>("academicYears")
      .find({})
      .sort({ startsOn: -1, _id: 1 })
      .toArray();
  }

  async listClassGroups(academicYearId?: ObjectId): Promise<ClassGroupDocument[]> {
    return this.database
      .collection<ClassGroupDocument>("classGroups")
      .find(academicYearId ? { academicYearId } : {})
      .sort({ gradeLevel: 1, name: 1, _id: 1 })
      .toArray();
  }

  async listSubjects(): Promise<SubjectDocument[]> {
    return this.database
      .collection<SubjectDocument>("subjects")
      .find({})
      .sort({ name: 1, _id: 1 })
      .toArray();
  }

  async createAcademicYear(value: AcademicYearDocument, actor: Actor): Promise<void> {
    await this.transaction(async (session) => {
      await this.database.collection<AcademicYearDocument>("academicYears").insertOne(value, {
        session,
      });
      await this.recordAudit(
        actor,
        "academic_year.created",
        "academic_year",
        value._id,
        session,
      );
    });
  }

  async createClassGroup(value: ClassGroupDocument, actor: Actor): Promise<void> {
    await this.transaction(async (session) => {
      const yearExists = await this.database
        .collection<AcademicYearDocument>("academicYears")
        .countDocuments({ _id: value.academicYearId }, { session });
      if (!yearExists) throw new MissingAcademicReferenceError();

      await this.database.collection<ClassGroupDocument>("classGroups").insertOne(value, {
        session,
      });
      await this.recordAudit(actor, "class_group.created", "class_group", value._id, session);
    });
  }

  async createSubject(value: SubjectDocument, actor: Actor): Promise<void> {
    await this.transaction(async (session) => {
      await this.database.collection<SubjectDocument>("subjects").insertOne(value, { session });
      await this.recordAudit(actor, "subject.created", "subject", value._id, session);
    });
  }

  async createCourse(value: CourseDocument, actor: Actor): Promise<CourseAggregate> {
    let aggregate: CourseAggregate | null = null;
    await this.transaction(async (session) => {
      const year = await this.database
        .collection<AcademicYearDocument>("academicYears")
        .findOne({ _id: value.academicYearId }, { session });
      const group = await this.database
        .collection<ClassGroupDocument>("classGroups")
        .findOne({ _id: value.classGroupId }, { session });
      const subject = await this.database
        .collection<SubjectDocument>("subjects")
        .findOne({ _id: value.subjectId }, { session });
      if (!year || !group || !subject || !group.academicYearId.equals(year._id)) {
        throw new MissingAcademicReferenceError();
      }

      await this.database.collection<CourseDocument>("courses").insertOne(value, { session });
      await this.recordAudit(actor, "course.created", "course", value._id, session);
      aggregate = { course: value, academicYear: year, classGroup: group, subject };
    });
    if (!aggregate) throw new Error("course creation finished without a result");
    return aggregate;
  }

  async updateAcademicYear(
    id: ObjectId,
    value: Pick<AcademicYearDocument, "name" | "startsOn" | "endsOn" | "status">,
    actor: Actor,
  ): Promise<AcademicYearDocument | null> {
    let updated: AcademicYearDocument | null = null;
    await this.transaction(async (session) => {
      const result = await this.database
        .collection<AcademicYearDocument>("academicYears")
        .updateOne({ _id: id }, { $set: { ...value, updatedAt: new Date() } }, { session });
      if (!result.matchedCount) return;
      updated = await this.database
        .collection<AcademicYearDocument>("academicYears")
        .findOne({ _id: id }, { session });
      await this.recordAudit(actor, "academic_year.updated", "academic_year", id, session);
    });
    return updated;
  }

  async deleteAcademicYear(id: ObjectId, actor: Actor): Promise<boolean> {
    let deleted = false;
    await this.transaction(async (session) => {
      const year = await this.database
        .collection<AcademicYearDocument>("academicYears")
        .findOne({ _id: id }, { session });
      if (!year) return;

      const [classCount, courseCount] = await Promise.all([
        this.database
          .collection<ClassGroupDocument>("classGroups")
          .countDocuments({ academicYearId: id }, { session }),
        this.database
          .collection<CourseDocument>("courses")
          .countDocuments({ academicYearId: id }, { session }),
      ]);
      if (classCount || courseCount) {
        throw new AcademicDependencyError(
          "Tahun ajaran masih dipakai oleh kelas atau course. Pindahkan atau hapus relasi secara terpisah sebelum menghapusnya.",
        );
      }

      const result = await this.database
        .collection<AcademicYearDocument>("academicYears")
        .deleteOne({ _id: id }, { session });
      deleted = result.deletedCount === 1;
      if (deleted) {
        await this.recordAudit(actor, "academic_year.deleted", "academic_year", id, session);
      }
    });
    return deleted;
  }

  async updateClassGroup(
    id: ObjectId,
    value: Pick<ClassGroupDocument, "academicYearId" | "name" | "gradeLevel">,
    actor: Actor,
  ): Promise<ClassGroupDocument | null> {
    let updated: ClassGroupDocument | null = null;
    await this.transaction(async (session) => {
      const current = await this.database
        .collection<ClassGroupDocument>("classGroups")
        .findOne({ _id: id }, { session });
      if (!current) return;

      const yearExists = await this.database
        .collection<AcademicYearDocument>("academicYears")
        .countDocuments({ _id: value.academicYearId }, { session });
      if (!yearExists) throw new MissingAcademicReferenceError();

      if (!current.academicYearId.equals(value.academicYearId)) {
        const courseCount = await this.database
          .collection<CourseDocument>("courses")
          .countDocuments({ classGroupId: id }, { session });
        if (courseCount) {
          throw new AcademicDependencyError(
            "Kelas sudah dipakai oleh course. Tahun ajarannya tidak dapat dipindahkan.",
          );
        }
      }

      await this.database
        .collection<ClassGroupDocument>("classGroups")
        .updateOne({ _id: id }, { $set: { ...value, updatedAt: new Date() } }, { session });
      updated = await this.database
        .collection<ClassGroupDocument>("classGroups")
        .findOne({ _id: id }, { session });
      await this.recordAudit(actor, "class_group.updated", "class_group", id, session);
    });
    return updated;
  }

  async deleteClassGroup(id: ObjectId, actor: Actor): Promise<boolean> {
    let deleted = false;
    await this.transaction(async (session) => {
      const group = await this.database
        .collection<ClassGroupDocument>("classGroups")
        .findOne({ _id: id }, { session });
      if (!group) return;

      const courseCount = await this.database
        .collection<CourseDocument>("courses")
        .countDocuments({ classGroupId: id }, { session });
      if (courseCount) {
        throw new AcademicDependencyError(
          "Kelas masih dipakai oleh course. Hapus atau ubah course secara terpisah sebelum menghapus kelas.",
        );
      }

      const result = await this.database
        .collection<ClassGroupDocument>("classGroups")
        .deleteOne({ _id: id }, { session });
      deleted = result.deletedCount === 1;
      if (deleted) {
        await this.recordAudit(actor, "class_group.deleted", "class_group", id, session);
      }
    });
    return deleted;
  }

  async updateSubject(
    id: ObjectId,
    value: Pick<SubjectDocument, "code" | "name">,
    actor: Actor,
  ): Promise<SubjectDocument | null> {
    let updated: SubjectDocument | null = null;
    await this.transaction(async (session) => {
      const result = await this.database
        .collection<SubjectDocument>("subjects")
        .updateOne({ _id: id }, { $set: { ...value, updatedAt: new Date() } }, { session });
      if (!result.matchedCount) return;
      updated = await this.database
        .collection<SubjectDocument>("subjects")
        .findOne({ _id: id }, { session });
      await this.recordAudit(actor, "subject.updated", "subject", id, session);
    });
    return updated;
  }

  async deleteSubject(id: ObjectId, actor: Actor): Promise<boolean> {
    let deleted = false;
    await this.transaction(async (session) => {
      const subject = await this.database
        .collection<SubjectDocument>("subjects")
        .findOne({ _id: id }, { session });
      if (!subject) return;

      const courseCount = await this.database
        .collection<CourseDocument>("courses")
        .countDocuments({ subjectId: id }, { session });
      if (courseCount) {
        throw new AcademicDependencyError(
          "Mata pelajaran masih dipakai oleh course. Hapus atau ubah course secara terpisah sebelum menghapusnya.",
        );
      }

      const result = await this.database
        .collection<SubjectDocument>("subjects")
        .deleteOne({ _id: id }, { session });
      deleted = result.deletedCount === 1;
      if (deleted) {
        await this.recordAudit(actor, "subject.deleted", "subject", id, session);
      }
    });
    return deleted;
  }

  async updateCourse(
    id: ObjectId,
    value: Pick<
      CourseDocument,
      "academicYearId" | "classGroupId" | "subjectId" | "name" | "status"
    >,
    actor: Actor,
  ): Promise<CourseAggregate | null> {
    let updated: CourseAggregate | null = null;
    await this.transaction(async (session) => {
      const current = await this.database
        .collection<CourseDocument>("courses")
        .findOne({ _id: id }, { session });
      if (!current) return;

      const contextChanged =
        !current.academicYearId.equals(value.academicYearId) ||
        !current.classGroupId.equals(value.classGroupId) ||
        !current.subjectId.equals(value.subjectId);
      if (contextChanged) {
        const dependency = await this.courseDependencyLabel(id, session);
        if (dependency) {
          throw new AcademicDependencyError(
            "Relasi course tidak dapat diubah karena masih memiliki " +
              dependency +
              ". Nama dan status tetap bisa diperbarui.",
          );
        }
      }

      const [year, group, subject] = await Promise.all([
        this.database
          .collection<AcademicYearDocument>("academicYears")
          .findOne({ _id: value.academicYearId }, { session }),
        this.database
          .collection<ClassGroupDocument>("classGroups")
          .findOne({ _id: value.classGroupId }, { session }),
        this.database
          .collection<SubjectDocument>("subjects")
          .findOne({ _id: value.subjectId }, { session }),
      ]);
      if (!year || !group || !subject || !group.academicYearId.equals(year._id)) {
        throw new MissingAcademicReferenceError();
      }

      await this.database
        .collection<CourseDocument>("courses")
        .updateOne({ _id: id }, { $set: { ...value, updatedAt: new Date() } }, { session });
      const course = await this.database
        .collection<CourseDocument>("courses")
        .findOne({ _id: id }, { session });
      if (!course) return;
      await this.recordAudit(actor, "course.updated", "course", id, session);
      updated = { course, academicYear: year, classGroup: group, subject };
    });
    return updated;
  }

  async deleteCourse(id: ObjectId, actor: Actor): Promise<boolean> {
    let deleted = false;
    await this.transaction(async (session) => {
      const course = await this.database
        .collection<CourseDocument>("courses")
        .findOne({ _id: id }, { session });
      if (!course) return;

      const dependency = await this.courseDependencyLabel(id, session);
      if (dependency) {
        throw new AcademicDependencyError(
          "Course masih memiliki " +
            dependency +
            ". Hapus data terkait secara terpisah sebelum menghapus course.",
        );
      }

      const result = await this.database
        .collection<CourseDocument>("courses")
        .deleteOne({ _id: id }, { session });
      deleted = result.deletedCount === 1;
      if (deleted) {
        await this.recordAudit(actor, "course.deleted", "course", id, session);
      }
    });
    return deleted;
  }

  async listCourses(
    actor: Actor,
    query: CourseListQuery,
  ): Promise<{ courses: CourseAggregate[]; total: number }> {
    const clauses: Document[] = [];
    if (actor.role === "teacher") {
      const assignments = await this.database
        .collection<MembershipDocument>("courseTeachers")
        .find({ teacherId: new ObjectId(actor.id) }, { projection: { courseId: 1 } })
        .toArray();
      clauses.push({ _id: { $in: assignments.map((item) => item.courseId) } });
    } else if (actor.role === "student") {
      const enrollments = await this.database
        .collection<MembershipDocument>("courseStudents")
        .find({ studentId: new ObjectId(actor.id) }, { projection: { courseId: 1 } })
        .toArray();
      clauses.push({ _id: { $in: enrollments.map((item) => item.courseId) } });
    } else if (actor.role !== "admin") {
      throw new CourseAccessDeniedError();
    }

    if (query.search) {
      const expression = new RegExp(escapeRegularExpression(query.search), "i");
      const subjects = await this.database
        .collection<SubjectDocument>("subjects")
        .find({ $or: [{ name: expression }, { code: expression }] }, { projection: { _id: 1 } })
        .toArray();
      clauses.push({
        $or: [
          { name: expression },
          { subjectId: { $in: subjects.map((subject) => subject._id) } },
        ],
      });
    }

    const filter: Document = clauses.length ? { $and: clauses } : {};
    const collection = this.database.collection<CourseDocument>("courses");
    const total = await collection.countDocuments(filter);
    const courses = await collection
      .find(filter)
      .sort({ name: 1, _id: 1 })
      .skip((query.page - 1) * query.per_page)
      .limit(query.per_page)
      .toArray();

    const years = await this.database
      .collection<AcademicYearDocument>("academicYears")
      .find({ _id: { $in: courses.map((course) => course.academicYearId) } })
      .toArray();
    const groups = await this.database
      .collection<ClassGroupDocument>("classGroups")
      .find({ _id: { $in: courses.map((course) => course.classGroupId) } })
      .toArray();
    const subjects = await this.database
      .collection<SubjectDocument>("subjects")
      .find({ _id: { $in: courses.map((course) => course.subjectId) } })
      .toArray();
    const yearById = new Map(years.map((item) => [item._id.toHexString(), item]));
    const groupById = new Map(groups.map((item) => [item._id.toHexString(), item]));
    const subjectById = new Map(subjects.map((item) => [item._id.toHexString(), item]));
    const aggregates: CourseAggregate[] = [];

    for (const course of courses) {
      const academicYear = yearById.get(course.academicYearId.toHexString());
      const classGroup = groupById.get(course.classGroupId.toHexString());
      const subject = subjectById.get(course.subjectId.toHexString());
      if (academicYear && classGroup && subject) {
        aggregates.push({ course, academicYear, classGroup, subject });
      }
    }

    return { courses: aggregates, total };
  }

  async courseMembers(courseId: ObjectId): Promise<{
    teachers: AcademicUserDocument[];
    students: AcademicUserDocument[];
  }> {
    const [teachers, students] = await Promise.all([
      this.listMembers("courseTeachers", "teacherId", courseId),
      this.listMembers("courseStudents", "studentId", courseId),
    ]);
    return { teachers, students };
  }

  async listEligibleMembers(input: {
    roles: string[];
    search: string;
    page: number;
    perPage: number;
  }): Promise<{ users: AcademicUserDocument[]; total: number }> {
    const filter: Document = { role: { $in: input.roles }, status: "active" };
    if (input.search) {
      const expression = new RegExp(escapeRegularExpression(input.search), "i");
      filter.$or = [{ name: expression }, { username: expression }];
    }

    const users = this.database.collection<AcademicUserDocument>("user");
    const total = await users.countDocuments(filter);
    const records = await users
      .find(filter)
      .project<AcademicUserDocument>({ _id: 1, username: 1, name: 1, role: 1, status: 1 })
      .sort({ name: 1, _id: 1 })
      .skip((input.page - 1) * input.perPage)
      .limit(input.perPage)
      .toArray();
    return { users: records, total };
  }

  async assertCourseManager(actor: Actor, courseId: ObjectId): Promise<void> {
    const courseExists = await this.database
      .collection<CourseDocument>("courses")
      .countDocuments({ _id: courseId });
    if (!courseExists) throw new CourseNotFoundError();

    if (actor.role === "admin") {
      return;
    }
    const collectionName = "courseTeachers";
    const relation = await this.database
      .collection<MembershipDocument>(collectionName)
      .findOne({
        courseId,
        teacherId: new ObjectId(actor.id),
      });
    if (!relation || actor.role !== "teacher") {
      throw new CourseAccessDeniedError();
    }
  }

  async replaceTeachers(courseId: ObjectId, userIds: ObjectId[], actor: Actor): Promise<void> {
    await this.replaceMembers({
      courseId,
      userIds,
      userRoles: ["teacher"],
      membershipCollection: "courseTeachers",
      userField: "teacherId",
      actor,
      action: "course.teachers_assigned",
    });
  }

  async replaceStudents(courseId: ObjectId, userIds: ObjectId[], actor: Actor): Promise<void> {
    await this.replaceMembers({
      courseId,
      userIds,
      userRoles: ["student"],
      membershipCollection: "courseStudents",
      userField: "studentId",
      actor,
      action: "course.students_assigned",
    });
  }

  private async listMembers(
    membershipCollection: "courseTeachers" | "courseStudents",
    userField: "teacherId" | "studentId",
    courseId: ObjectId,
  ): Promise<AcademicUserDocument[]> {
    const memberships = await this.database
      .collection<MembershipDocument>(membershipCollection)
      .find({ courseId })
      .toArray();
    const userIds = memberships
      .map((membership) => membership[userField])
      .filter((id): id is ObjectId => id instanceof ObjectId);
    return this.database
      .collection<AcademicUserDocument>("user")
      .find({ _id: { $in: userIds } })
      .project<AcademicUserDocument>({ _id: 1, username: 1, name: 1, role: 1, status: 1 })
      .sort({ name: 1, _id: 1 })
      .toArray();
  }

  private async replaceMembers(input: {
    courseId: ObjectId;
    userIds: ObjectId[];
    userRoles: string[];
    membershipCollection: "courseTeachers" | "courseStudents";
    userField: "teacherId" | "studentId";
    actor: Actor;
    action: string;
  }): Promise<void> {
    await this.transaction(async (session) => {
      const courseExists = await this.database
        .collection<CourseDocument>("courses")
        .countDocuments({ _id: input.courseId }, { session });
      if (!courseExists) throw new MissingAcademicReferenceError();

      const eligibleCount = await this.database
        .collection<AcademicUserDocument>("user")
        .countDocuments(
          {
            _id: { $in: input.userIds },
            role: { $in: input.userRoles },
            status: "active",
          },
          { session },
        );
      if (eligibleCount !== input.userIds.length) throw new IneligibleMemberError();

      await this.database
        .collection<MembershipDocument>(input.membershipCollection)
        .deleteMany({ courseId: input.courseId }, { session });
      await this.database.collection<MembershipDocument>(input.membershipCollection).insertMany(
        input.userIds.map((userId) => ({
          courseId: input.courseId,
          [input.userField]: userId,
          ...(input.userField === "teacherId"
            ? { assignedAt: new Date() }
            : { enrolledAt: new Date() }),
        })),
        { session },
      );
      await this.recordAudit(input.actor, input.action, "course", input.courseId, session, {
        count: input.userIds.length,
      });
    });
  }

  private async courseDependencyLabel(
    courseId: ObjectId,
    session: ClientSession,
  ): Promise<string | null> {
    const dependencies: [string, string][] = [
      ["courseTeachers", "penugasan guru"],
      ["courseStudents", "anggota siswa"],
      ["assignments", "tugas atau pengumpulan"],
      ["courseMaterials", "materi"],
      ["practiceQuizzes", "kuis atau ujian"],
      ["courseAnnouncements", "pengumuman"],
    ];
    for (const [collectionName, label] of dependencies) {
      const count = await this.database
        .collection<Document>(collectionName)
        .countDocuments({ courseId }, { session });
      if (count > 0) return label;
    }
    return null;
  }

  private async recordAudit(
    actor: Actor,
    action: string,
    entityType: string,
    entityId: ObjectId,
    session: ClientSession,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    await this.database.collection<Document>("auditLogs").insertOne(
      {
        _id: new ObjectId(),
        actorId: new ObjectId(actor.id),
        action,
        entityType,
        entityId,
        metadata,
        createdAt: new Date(),
      },
      { session },
    );
  }
}

export class MissingAcademicReferenceError extends Error {
  constructor() {
    super("academic reference not found");
    this.name = "MissingAcademicReferenceError";
  }
}

export class IneligibleMemberError extends Error {
  constructor() {
    super("course member must be an active user with an accepted role");
    this.name = "IneligibleMemberError";
  }
}

export class CourseAccessDeniedError extends Error {
  constructor() {
    super("course is not available to this user");
    this.name = "CourseAccessDeniedError";
  }
}

export class CourseNotFoundError extends Error {
  constructor() {
    super("course not found");
    this.name = "CourseNotFoundError";
  }
}

export class AcademicDependencyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AcademicDependencyError";
  }
}

function escapeRegularExpression(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
