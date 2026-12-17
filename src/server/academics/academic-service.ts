import "server-only";

import { ObjectId } from "mongodb";

import type { Role } from "@/domain/identity/roles";
import type {
  CreateAcademicYearInput,
  CreateClassGroupInput,
  CreateCourseInput,
  CreateSubjectInput,
  CourseListQuery,
  EligibleMemberQuery,
  UpdateAcademicYearInput,
  UpdateClassGroupInput,
  UpdateCourseInput,
  UpdateSubjectInput,
} from "@/features/academics/schemas/academic-schemas";
import type {
  AcademicYearRecord,
  ClassGroupRecord,
  CourseMembers,
  CourseRecord,
  EligibleMember,
  SubjectRecord,
} from "@/features/academics/types/academic";
import type { Actor } from "@/server/auth/get-actor";
import {
  AcademicRepository,
  AcademicDependencyError,
  CourseAccessDeniedError,
  CourseNotFoundError,
  IneligibleMemberError,
  MissingAcademicReferenceError,
  type AcademicYearDocument,
  type ClassGroupDocument,
  type CourseAggregate,
  type SubjectDocument,
} from "@/server/academics/academic-repository";
import {
  AcademicServiceError,
  academicConflict,
  academicNotFound,
  academicReferenceInvalid,
} from "@/server/academics/academic-errors";
import {
  assertCanAssignStudents,
  assertCanManageAcademicStructure,
  assertCanReadAcademicStructure,
  isSchoolAdmin,
} from "@/server/academics/academic-permissions";

function requireObjectId(value: string): ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value) || !ObjectId.isValid(value)) {
    throw new AcademicServiceError(400, "INVALID_ID", "ID data tidak valid.");
  }
  return new ObjectId(value);
}

function mapAcademicError(error: unknown): never {
  if (error instanceof AcademicServiceError) throw error;
  if (error instanceof AcademicDependencyError) {
    throw new AcademicServiceError(409, "ACADEMIC_DEPENDENCY_EXISTS", error.message);
  }
  if (error instanceof MissingAcademicReferenceError) throw academicReferenceInvalid();
  if (error instanceof IneligibleMemberError) {
    throw new AcademicServiceError(
      422,
      "ASSIGNMENT_MEMBER_INVALID",
      "Pilih pengguna aktif dengan role yang sesuai untuk course ini.",
    );
  }
  if (error instanceof CourseNotFoundError) {
    throw academicNotFound("Course tidak ditemukan.");
  }
  if (error instanceof CourseAccessDeniedError) {
    throw new AcademicServiceError(
      403,
      "COURSE_ACCESS_DENIED",
      "Course tidak tersedia untuk akun ini.",
    );
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11_000) {
    throw academicConflict("Data akademik dengan identitas tersebut sudah tersedia.");
  }
  throw new AcademicServiceError(
    500,
    "ACADEMIC_OPERATION_FAILED",
    "Permintaan data akademik belum dapat diproses.",
  );
}

function yearRecord(year: AcademicYearDocument): AcademicYearRecord {
  return {
    id: year._id.toHexString(),
    name: year.name,
    starts_on: year.startsOn.toISOString(),
    ends_on: year.endsOn.toISOString(),
    status: year.status,
  };
}

function classGroupRecord(group: ClassGroupDocument): ClassGroupRecord {
  return {
    id: group._id.toHexString(),
    academic_year_id: group.academicYearId.toHexString(),
    name: group.name,
    grade_level: group.gradeLevel,
  };
}

function subjectRecord(subject: SubjectDocument): SubjectRecord {
  return { id: subject._id.toHexString(), code: subject.code, name: subject.name };
}

function courseRecord(value: CourseAggregate): CourseRecord {
  return {
    id: value.course._id.toHexString(),
    name: value.course.name,
    status: value.course.status,
    academic_year: yearRecord(value.academicYear),
    class_group: classGroupRecord(value.classGroup),
    subject: subjectRecord(value.subject),
  };
}

function memberRecord(user: {
  _id: ObjectId;
  username: string;
  name: string;
  role: string;
  status: "active" | "inactive";
}): CourseMembers["teachers"][number] {
  return {
    id: user._id.toHexString(),
    identifier: user.username,
    full_name: user.name,
    role: user.role as Role,
    status: user.status,
  };
}

export class AcademicService {
  constructor(private readonly repository: AcademicRepository) {}

  static async connect(): Promise<AcademicService> {
    return new AcademicService(await AcademicRepository.connect());
  }

  async listAcademicYears(actor: Actor): Promise<AcademicYearRecord[]> {
    assertCanReadAcademicStructure(actor.role);
    try {
      const records = await this.repository.listAcademicYears();
      return records.map(yearRecord);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async createAcademicYear(
    actor: Actor,
    input: CreateAcademicYearInput,
  ): Promise<AcademicYearRecord> {
    assertCanManageAcademicStructure(actor.role);
    const now = new Date();
    const record: AcademicYearDocument = {
      _id: new ObjectId(),
      name: input.name.trim(),
      startsOn: parseDate(input.starts_on),
      endsOn: parseDate(input.ends_on),
      status: input.status,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await this.repository.ensureIndexes();
      await this.repository.createAcademicYear(record, actor);
      return yearRecord(record);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async updateAcademicYear(
    actor: Actor,
    idValue: string,
    input: UpdateAcademicYearInput,
  ): Promise<AcademicYearRecord> {
    assertCanManageAcademicStructure(actor.role);
    const id = requireObjectId(idValue);
    try {
      await this.repository.ensureIndexes();
      const updated = await this.repository.updateAcademicYear(
        id,
        {
          name: input.name.trim(),
          startsOn: parseDate(input.starts_on),
          endsOn: parseDate(input.ends_on),
          status: input.status,
        },
        actor,
      );
      if (!updated) throw academicNotFound("Tahun ajaran tidak ditemukan.");
      return yearRecord(updated);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async deleteAcademicYear(actor: Actor, idValue: string): Promise<void> {
    assertCanManageAcademicStructure(actor.role);
    try {
      const deleted = await this.repository.deleteAcademicYear(requireObjectId(idValue), actor);
      if (!deleted) throw academicNotFound("Tahun ajaran tidak ditemukan.");
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async listClassGroups(actor: Actor, academicYearId?: string): Promise<ClassGroupRecord[]> {
    assertCanReadAcademicStructure(actor.role);
    try {
      const id = academicYearId ? requireObjectId(academicYearId) : undefined;
      const records = await this.repository.listClassGroups(id);
      return records.map(classGroupRecord);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async createClassGroup(
    actor: Actor,
    input: CreateClassGroupInput,
  ): Promise<ClassGroupRecord> {
    assertCanManageAcademicStructure(actor.role);
    const now = new Date();
    const record: ClassGroupDocument = {
      _id: new ObjectId(),
      academicYearId: requireObjectId(input.academic_year_id),
      name: input.name.trim(),
      gradeLevel: input.grade_level,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await this.repository.ensureIndexes();
      await this.repository.createClassGroup(record, actor);
      return classGroupRecord(record);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async updateClassGroup(
    actor: Actor,
    idValue: string,
    input: UpdateClassGroupInput,
  ): Promise<ClassGroupRecord> {
    assertCanManageAcademicStructure(actor.role);
    const id = requireObjectId(idValue);
    try {
      await this.repository.ensureIndexes();
      const updated = await this.repository.updateClassGroup(
        id,
        {
          academicYearId: requireObjectId(input.academic_year_id),
          name: input.name.trim(),
          gradeLevel: input.grade_level,
        },
        actor,
      );
      if (!updated) throw academicNotFound("Kelas tidak ditemukan.");
      return classGroupRecord(updated);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async deleteClassGroup(actor: Actor, idValue: string): Promise<void> {
    assertCanManageAcademicStructure(actor.role);
    try {
      const deleted = await this.repository.deleteClassGroup(requireObjectId(idValue), actor);
      if (!deleted) throw academicNotFound("Kelas tidak ditemukan.");
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async listSubjects(actor: Actor): Promise<SubjectRecord[]> {
    assertCanReadAcademicStructure(actor.role);
    try {
      const records = await this.repository.listSubjects();
      return records.map(subjectRecord);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async createSubject(actor: Actor, input: CreateSubjectInput): Promise<SubjectRecord> {
    assertCanManageAcademicStructure(actor.role);
    const now = new Date();
    const record: SubjectDocument = {
      _id: new ObjectId(),
      code: input.code.trim().toLocaleUpperCase("en-US"),
      name: input.name.trim(),
      createdAt: now,
      updatedAt: now,
    };

    try {
      await this.repository.ensureIndexes();
      await this.repository.createSubject(record, actor);
      return subjectRecord(record);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async updateSubject(
    actor: Actor,
    idValue: string,
    input: UpdateSubjectInput,
  ): Promise<SubjectRecord> {
    assertCanManageAcademicStructure(actor.role);
    const id = requireObjectId(idValue);
    try {
      await this.repository.ensureIndexes();
      const updated = await this.repository.updateSubject(
        id,
        {
          code: input.code.trim().toLocaleUpperCase("en-US"),
          name: input.name.trim(),
        },
        actor,
      );
      if (!updated) throw academicNotFound("Mata pelajaran tidak ditemukan.");
      return subjectRecord(updated);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async deleteSubject(actor: Actor, idValue: string): Promise<void> {
    assertCanManageAcademicStructure(actor.role);
    try {
      const deleted = await this.repository.deleteSubject(requireObjectId(idValue), actor);
      if (!deleted) throw academicNotFound("Mata pelajaran tidak ditemukan.");
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async listCourses(
    actor: Actor,
    query: CourseListQuery,
  ): Promise<{ courses: CourseRecord[]; total: number }> {
    try {
      const result = await this.repository.listCourses(actor, query);
      return { courses: result.courses.map(courseRecord), total: result.total };
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async createCourse(actor: Actor, input: CreateCourseInput): Promise<CourseRecord> {
    assertCanManageAcademicStructure(actor.role);
    const now = new Date();
    const yearId = requireObjectId(input.academic_year_id);
    const groupId = requireObjectId(input.class_group_id);
    const subjectId = requireObjectId(input.subject_id);
    const record = {
      _id: new ObjectId(),
      academicYearId: yearId,
      classGroupId: groupId,
      subjectId,
      name: input.name.trim(),
      status: "active" as const,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await this.repository.ensureIndexes();
      const aggregate = await this.repository.createCourse(record, actor);
      return courseRecord(aggregate);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async updateCourse(
    actor: Actor,
    idValue: string,
    input: UpdateCourseInput,
  ): Promise<CourseRecord> {
    assertCanManageAcademicStructure(actor.role);
    const id = requireObjectId(idValue);
    try {
      await this.repository.ensureIndexes();
      const updated = await this.repository.updateCourse(
        id,
        {
          academicYearId: requireObjectId(input.academic_year_id),
          classGroupId: requireObjectId(input.class_group_id),
          subjectId: requireObjectId(input.subject_id),
          name: input.name.trim(),
          status: input.status,
        },
        actor,
      );
      if (!updated) throw academicNotFound("Course tidak ditemukan.");
      return courseRecord(updated);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async deleteCourse(actor: Actor, idValue: string): Promise<void> {
    assertCanManageAcademicStructure(actor.role);
    try {
      const deleted = await this.repository.deleteCourse(requireObjectId(idValue), actor);
      if (!deleted) throw academicNotFound("Course tidak ditemukan.");
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async courseMembers(actor: Actor, courseIdValue: string): Promise<CourseMembers> {
    const courseId = requireObjectId(courseIdValue);
    try {
      await this.repository.assertCourseManager(actor, courseId);
      const members = await this.repository.courseMembers(courseId);
      return {
        teachers: members.teachers.map(memberRecord),
        students: members.students.map(memberRecord),
      };
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async eligibleMembers(
    actor: Actor,
    courseIdValue: string,
    query: EligibleMemberQuery,
  ): Promise<{ users: EligibleMember[]; total: number }> {
    const courseId = requireObjectId(courseIdValue);
    try {
      if (query.type === "students") assertCanAssignStudents(actor.role);
      await this.repository.assertCourseManager(actor, courseId);
      const result = await this.repository.listEligibleMembers({
        roles: query.type === "teachers" ? ["teacher"] : ["student"],
        search: query.search,
        page: query.page,
        perPage: query.per_page,
      });
      return { users: result.users.map(memberRecord), total: result.total };
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async assignTeachers(
    actor: Actor,
    courseIdValue: string,
    userIdValues: string[],
  ): Promise<void> {
    if (!isSchoolAdmin(actor.role)) {
      throw new AcademicServiceError(
        403,
        "COURSE_ASSIGNMENT_DENIED",
        "Role ini tidak dapat menetapkan guru pada course.",
      );
    }
    const courseId = requireObjectId(courseIdValue);
    const userIds = userIdValues.map(requireObjectId);
    try {
      await this.repository.ensureIndexes();
      if (!isSchoolAdmin(actor.role))
        await this.repository.assertCourseManager(actor, courseId);
      await this.repository.replaceTeachers(courseId, userIds, actor);
    } catch (error) {
      mapAcademicError(error);
    }
  }

  async assignStudents(
    actor: Actor,
    courseIdValue: string,
    userIdValues: string[],
  ): Promise<void> {
    assertCanAssignStudents(actor.role);
    const courseId = requireObjectId(courseIdValue);
    const userIds = userIdValues.map(requireObjectId);
    try {
      await this.repository.ensureIndexes();
      await this.repository.replaceStudents(courseId, userIds, actor);
    } catch (error) {
      mapAcademicError(error);
    }
  }
}

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}
