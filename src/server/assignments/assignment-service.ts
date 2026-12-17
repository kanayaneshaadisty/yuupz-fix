import "server-only";

import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { ObjectId } from "mongodb";

import type {
  AssignmentListQuery,
  GradeSubmissionInput,
  ReturnSubmissionInput,
  SubmissionListQuery,
  SubmitAssignmentInput,
  WriteAssignmentInput,
} from "@/features/assignments/schemas/assignment-schemas";
import type {
  AssignmentRecord,
  AssignmentSubmission,
} from "@/features/assignments/types/assignment";
import type { Actor } from "@/server/auth/get-actor";
import { safeSubmissionAttachmentUrl } from "@/features/assignments/lib/submission-url";
import {
  decodeRubric,
  encodeRubric,
  encodeRubricScores,
} from "@/server/assignments/assignment-rubric";
import {
  AssignmentLockedError,
  AssignmentNotFoundError,
  AssignmentServiceError,
  SubmissionConflictError,
  SubmissionStateError,
} from "@/server/assignments/assignment-errors";
import {
  AssignmentRepository,
  type AssignmentDocument,
  type SubmissionAttachmentDocument,
  type SubmissionAttachmentDownload,
  type SubmissionDocument,
} from "@/server/assignments/assignment-repository";
import { validateMaterialAttachment } from "@/server/materials/material-attachment-validation";
import { MaterialServiceError } from "@/server/materials/material-errors";

const TEACHING_ROLES = new Set(["teacher"]);
const ASSIGNMENT_ROLES = new Set(["teacher", "student"]);

export class AssignmentService {
  constructor(private readonly repository: AssignmentRepository) {}

  static async connect(): Promise<AssignmentService> {
    return new AssignmentService(await AssignmentRepository.connect());
  }

  async list(actor: Actor, query: AssignmentListQuery) {
    if (!ASSIGNMENT_ROLES.has(actor.role)) {
      throw new AssignmentServiceError(
        403,
        "ASSIGNMENT_READ_DENIED",
        "Tugas tidak tersedia untuk role ini.",
      );
    }
    if (actor.role === "student" && query.status === "draft") {
      throw new AssignmentServiceError(
        400,
        "ASSIGNMENT_STATUS_INVALID",
        "Status tugas tidak valid.",
      );
    }
    if (query.course_id) {
      const courseId = toObjectId(query.course_id);
      if (actor.role === "student") await this.requireCourseStudent(actor, courseId);
      else await this.requireCourseManager(actor, courseId);
    }
    return this.repository.list(query, actor);
  }

  async create(actor: Actor, input: WriteAssignmentInput): Promise<AssignmentRecord> {
    this.requireTeachingRole(actor);
    const courseId = toObjectId(input.course_id);
    if (!(await this.repository.courseExists(courseId))) {
      throw new AssignmentServiceError(
        422,
        "ACADEMIC_REFERENCE_INVALID",
        "Course yang dipilih tidak tersedia.",
      );
    }
    await this.requireCourseManager(actor, courseId);
    const dueAt = new Date(input.due_at);
    const now = new Date();
    if (!dueAt || !Number.isFinite(dueAt.getTime()) || dueAt <= now) {
      throw new AssignmentServiceError(
        422,
        "ASSIGNMENT_DUE_INVALID",
        "Batas pengumpulan harus berada di masa depan.",
      );
    }
    const assignment: AssignmentDocument = {
      _id: new ObjectId(),
      courseId,
      authorId: toObjectId(actor.id),
      title: input.title.trim(),
      instructions: input.instructions.trim(),
      dueAt,
      maxScore: input.max_score,
      rubricJson: encodeRubric(input.rubric, input.max_score),
      status: "draft",
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.repository.ensureIndexes();
      await this.repository.create(assignment, actor);
      return requireAssignmentRecord(await this.repository.findWithCourse(assignment._id));
    } catch (error) {
      throw mapAssignmentError(error);
    }
  }

  async update(
    actor: Actor,
    assignmentIdValue: string,
    input: WriteAssignmentInput,
  ): Promise<AssignmentRecord> {
    const current = await this.requireTeachingOwner(actor, assignmentIdValue);
    if (!current.courseId.equals(toObjectId(input.course_id))) {
      throw new AssignmentServiceError(
        409,
        "ASSIGNMENT_COURSE_IMMUTABLE",
        "Course tugas tidak dapat dipindahkan.",
      );
    }
    const dueAt = new Date(input.due_at);
    try {
      await this.repository.ensureIndexes();
      await this.repository.updateDraft(
        current._id,
        {
          title: input.title.trim(),
          instructions: input.instructions.trim(),
          dueAt,
          maxScore: input.max_score,
          rubricJson: encodeRubric(input.rubric, input.max_score),
        },
        actor,
        new Date(),
      );
      return requireAssignmentRecord(await this.repository.findWithCourse(current._id));
    } catch (error) {
      throw mapAssignmentError(error);
    }
  }

  async publish(actor: Actor, assignmentIdValue: string): Promise<void> {
    const assignment = await this.requireTeachingOwner(actor, assignmentIdValue);
    const now = new Date();
    if (assignment.dueAt <= now) {
      throw new AssignmentServiceError(
        409,
        "ASSIGNMENT_DUE_PASSED",
        "Tugas dengan batas waktu lampau tidak dapat dipublikasikan.",
      );
    }
    try {
      await this.repository.ensureIndexes();
      await this.repository.publish(assignment._id, actor, now);
    } catch (error) {
      throw mapAssignmentError(error);
    }
  }

  async submit(
    actor: Actor,
    assignmentIdValue: string,
    input: SubmitAssignmentInput,
    file?: { fileName: string; data: Uint8Array },
  ): Promise<void> {
    if (actor.role !== "student") {
      throw new AssignmentServiceError(
        403,
        "ASSIGNMENT_SUBMIT_DENIED",
        "Pengumpulan tugas hanya tersedia untuk siswa.",
      );
    }
    const assignmentId = toObjectId(assignmentIdValue);
    const assignment = await this.repository.find(assignmentId);
    if (!assignment) throw new AssignmentNotFoundError();
    const now = new Date();
    if (assignment.status !== "published" || now >= assignment.dueAt) {
      throw new AssignmentServiceError(
        409,
        "ASSIGNMENT_CLOSED",
        "Tugas tidak tersedia untuk dikumpulkan.",
      );
    }
    await this.requireCourseStudent(actor, assignment.courseId);
    validateAttachmentUrl(input.attachment_url);

    const content = input.content.trim();
    const attachmentUrl = input.attachment_url.trim();
    if (!content && !attachmentUrl && !file) {
      throw new AssignmentServiceError(
        400,
        "ASSIGNMENT_SUBMISSION_EMPTY",
        "Tulis jawaban, tambahkan tautan, atau pilih file sebelum mengumpulkan.",
      );
    }

    const submissionId = new ObjectId();
    let fileAttachment: SubmissionDocument["fileAttachment"];
    let attachmentDocument: SubmissionAttachmentDocument | undefined;
    if (file) {
      const data = Buffer.from(file.data);
      try {
        const validated = validateMaterialAttachment(file.fileName, data);
        const attachmentId = new ObjectId();
        const checksumSha256 = createHash("sha256").update(data).digest("hex");
        fileAttachment = {
          attachmentId,
          fileName: validated.fileName,
          contentType: validated.contentType,
          sizeBytes: data.byteLength,
          checksumSha256,
        };
        attachmentDocument = {
          _id: attachmentId,
          ...fileAttachment,
          submissionId,
          assignmentId,
          studentId: toObjectId(actor.id),
          fileData: data,
          createdAt: now,
        };
      } catch (error) {
        if (error instanceof MaterialServiceError) {
          throw new AssignmentServiceError(error.status, error.code, error.message);
        }
        throw error;
      }
    }

    const submission: SubmissionDocument = {
      _id: submissionId,
      assignmentId,
      studentId: toObjectId(actor.id),
      content,
      attachmentUrl,
      ...(fileAttachment ? { fileAttachment } : {}),
      status: "submitted",
      score: null,
      feedback: "",
      submittedAt: now,
      gradedAt: null,
      gradedBy: null,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.repository.ensureIndexes();
      await this.repository.submit(submission, attachmentDocument);
    } catch (error) {
      throw mapAssignmentError(error);
    }
  }

  async getSubmissionAttachment(
    actor: Actor,
    submissionIdValue: string,
  ): Promise<SubmissionAttachmentDownload> {
    if (actor.role !== "student" && actor.role !== "teacher") {
      throw new AssignmentServiceError(
        403,
        "ASSIGNMENT_ATTACHMENT_READ_DENIED",
        "File pengumpulan tidak tersedia untuk role ini.",
      );
    }

    try {
      const submission = await this.findSubmission(submissionIdValue);
      const assignment = await this.findAssignment(submission.assignmentId);
      if (actor.role === "student") {
        if (!submission.studentId.equals(toObjectId(actor.id)))
          throw new AssignmentNotFoundError();
        await this.requireCourseStudent(actor, assignment.courseId);
      } else {
        await this.requireCourseManager(actor, assignment.courseId);
      }

      const attachment = await this.repository.findSubmissionAttachment(submission._id);
      if (!attachment) throw new AssignmentNotFoundError();
      return attachment;
    } catch (error) {
      throw mapAssignmentError(error);
    }
  }

  async listSubmissions(
    actor: Actor,
    assignmentIdValue: string,
    query: SubmissionListQuery,
  ): Promise<{ submissions: AssignmentSubmission[]; total: number }> {
    const assignment = await this.requireTeachingOwner(actor, assignmentIdValue);
    try {
      return await this.repository.listSubmissions(assignment._id, query);
    } catch (error) {
      throw mapAssignmentError(error);
    }
  }

  async grade(
    actor: Actor,
    submissionIdValue: string,
    input: GradeSubmissionInput,
  ): Promise<void> {
    this.requireTeachingRole(actor);
    const submission = await this.findSubmission(submissionIdValue);
    const assignment = await this.findAssignment(submission.assignmentId);
    await this.requireCourseManager(actor, assignment.courseId);
    if (input.score > assignment.maxScore) {
      throw new AssignmentServiceError(
        422,
        "ASSIGNMENT_SCORE_INVALID",
        "Nilai tidak boleh melebihi skor maksimal.",
      );
    }
    try {
      const rubricScoresJson = encodeRubricScores(
        assignment.rubricJson,
        input.rubric_scores,
        input.score,
      );
      await this.repository.grade(
        submission._id,
        actor,
        input.score,
        input.feedback.trim(),
        rubricScoresJson,
        new Date(),
      );
    } catch (error) {
      throw mapAssignmentError(error);
    }
  }

  async returnForRevision(
    actor: Actor,
    submissionIdValue: string,
    input: ReturnSubmissionInput,
  ): Promise<void> {
    this.requireTeachingRole(actor);
    const submission = await this.findSubmission(submissionIdValue);
    const assignment = await this.findAssignment(submission.assignmentId);
    await this.requireCourseManager(actor, assignment.courseId);
    const now = new Date();
    if (assignment.status !== "published" || assignment.dueAt <= now) {
      throw new AssignmentServiceError(
        409,
        "ASSIGNMENT_RETURN_CLOSED",
        "Tugas tidak terbuka untuk permintaan revisi.",
      );
    }
    try {
      await this.repository.returnForRevision(
        submission._id,
        actor,
        input.feedback.trim(),
        now,
      );
    } catch (error) {
      throw mapAssignmentError(error);
    }
  }

  private async requireTeachingOwner(
    actor: Actor,
    idValue: string,
  ): Promise<AssignmentDocument> {
    this.requireTeachingRole(actor);
    const assignment = await this.findAssignment(toObjectId(idValue));
    await this.requireCourseManager(actor, assignment.courseId);
    return assignment;
  }

  private async requireCourseManager(actor: Actor, courseId: ObjectId): Promise<void> {
    if (!TEACHING_ROLES.has(actor.role)) throw courseAccessDenied();
    if (
      !(await this.repository.hasCourseMembership(
        "courseTeachers",
        "teacherId",
        courseId,
        toObjectId(actor.id),
      ))
    ) {
      throw courseAccessDenied();
    }
  }

  private async requireCourseStudent(actor: Actor, courseId: ObjectId): Promise<void> {
    if (actor.role !== "student") throw courseAccessDenied();
    if (
      !(await this.repository.hasCourseMembership(
        "courseStudents",
        "studentId",
        courseId,
        toObjectId(actor.id),
      ))
    ) {
      throw courseAccessDenied();
    }
  }

  private async findAssignment(id: ObjectId): Promise<AssignmentDocument> {
    const assignment = await this.repository.find(id);
    if (!assignment) throw new AssignmentNotFoundError();
    return assignment;
  }

  private async findSubmission(idValue: string): Promise<SubmissionDocument> {
    const submission = await this.repository.findSubmission(toObjectId(idValue));
    if (!submission) throw new AssignmentNotFoundError();
    return submission;
  }

  private requireTeachingRole(actor: Actor): void {
    if (!TEACHING_ROLES.has(actor.role)) {
      throw new AssignmentServiceError(
        403,
        "ASSIGNMENT_WRITE_DENIED",
        "Hanya guru yang ditugaskan dapat mengelola tugas.",
      );
    }
  }
}

function validateAttachmentUrl(value: string): void {
  if (safeSubmissionAttachmentUrl(value) === undefined) {
    throw new AssignmentServiceError(
      422,
      "ASSIGNMENT_ATTACHMENT_URL_INVALID",
      "Tautan lampiran harus menggunakan alamat HTTP atau HTTPS.",
    );
  }
}

function toObjectId(value: string): ObjectId {
  if (!ObjectId.isValid(value)) {
    throw new AssignmentServiceError(400, "ASSIGNMENT_ID_INVALID", "ID tugas tidak valid.");
  }
  return new ObjectId(value);
}

function requireAssignmentRecord(
  record: (AssignmentDocument & { courseName: string }) | null,
): AssignmentRecord {
  if (!record) throw new AssignmentNotFoundError();
  return {
    id: record._id.toHexString(),
    course_id: record.courseId.toHexString(),
    course_name: record.courseName,
    author_id: record.authorId.toHexString(),
    title: record.title,
    instructions: record.instructions,
    due_at: record.dueAt.toISOString(),
    max_score: record.maxScore,
    ...(decodeRubric(record.rubricJson).length
      ? { rubric: decodeRubric(record.rubricJson) }
      : {}),
    status: record.status,
    published_at: record.publishedAt?.toISOString() ?? null,
    created_at: record.createdAt.toISOString(),
    updated_at: record.updatedAt.toISOString(),
  };
}

function courseAccessDenied(): AssignmentServiceError {
  return new AssignmentServiceError(
    403,
    "COURSE_ACCESS_DENIED",
    "Course tidak tersedia untuk akun ini.",
  );
}

function mapAssignmentError(error: unknown): AssignmentServiceError {
  if (error instanceof AssignmentServiceError) return error;
  if (error instanceof AssignmentNotFoundError) {
    return new AssignmentServiceError(404, "ASSIGNMENT_NOT_FOUND", "Tugas tidak ditemukan.");
  }
  if (error instanceof AssignmentLockedError) {
    return new AssignmentServiceError(
      409,
      "ASSIGNMENT_LOCKED",
      "Tugas yang telah dipublikasikan tidak dapat diubah.",
    );
  }
  if (error instanceof SubmissionConflictError) {
    return new AssignmentServiceError(
      409,
      "ASSIGNMENT_RESUBMISSION_DENIED",
      "Pengumpulan hanya dapat diperbaiki setelah dikembalikan guru.",
    );
  }
  if (error instanceof SubmissionStateError) {
    return new AssignmentServiceError(
      409,
      "ASSIGNMENT_SUBMISSION_STATE_INVALID",
      "Status pengumpulan tidak memungkinkan tindakan ini.",
    );
  }
  return new AssignmentServiceError(
    500,
    "ASSIGNMENT_OPERATION_FAILED",
    "Permintaan tugas belum dapat diproses.",
  );
}
