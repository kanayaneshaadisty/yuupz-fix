import "server-only";

import { createHash } from "node:crypto";
import { ObjectId } from "mongodb";

import type { MaterialAttachment, MaterialRecord } from "@/features/materials/types/material";
import type { MaterialContentDocument } from "@/features/materials/types/material-content";
import { materialContentSchema } from "@/features/materials/lib/material-content";
import {
  collectMaterialImageIds,
  materialContentPlainText,
} from "@/features/materials/lib/material-content-model";
import type {
  MaterialListQuery,
  WriteMaterialInput,
} from "@/features/materials/schemas/material-schemas";
import type { Actor } from "@/server/auth/get-actor";
import {
  MaterialServiceError,
  MaterialAttachmentNotFoundError,
  MaterialAttachmentLimitError,
  MaterialAttachmentInUseError,
  MaterialLockedError,
  MaterialImageReferenceInvalidError,
  MaterialNotFoundError,
} from "@/server/materials/material-errors";
import { validateMaterialAttachment } from "@/server/materials/material-attachment-validation";
import {
  attachmentDataBuffer,
  MaterialRepository,
  type MaterialAttachmentDocument,
  type MaterialAttachmentMetadata,
  type MaterialDocument,
  type MaterialListDocument,
} from "@/server/materials/material-repository";

const TEACHING_ROLES = new Set(["teacher"]);
const MATERIAL_READ_ROLES = new Set(["teacher", "student"]);

export type MaterialAttachmentDownload = {
  fileName: string;
  contentType: string;
  data: Buffer;
};

export class MaterialService {
  constructor(private readonly repository: MaterialRepository) {}

  static async connect(): Promise<MaterialService> {
    return new MaterialService(await MaterialRepository.connect());
  }

  async list(
    actor: Actor,
    query: MaterialListQuery,
  ): Promise<{ data: MaterialRecord[]; total: number }> {
    if (!MATERIAL_READ_ROLES.has(actor.role)) {
      throw new MaterialServiceError(
        403,
        "MATERIAL_READ_DENIED",
        "Materi tidak tersedia untuk role ini.",
      );
    }
    if (actor.role === "student" && query.status && query.status !== "published") {
      throw new MaterialServiceError(
        400,
        "MATERIAL_STATUS_INVALID",
        "Status materi tidak valid.",
      );
    }
    if (query.course_id) {
      const courseId = requireObjectId(query.course_id);
      if (actor.role === "student") await this.requireCourseStudent(actor, courseId);
      else await this.requireCourseManager(actor, courseId);
    }

    const result = await this.repository.list(
      {
        ...(query.course_id ? { courseId: requireObjectId(query.course_id) } : {}),
        search: query.search,
        status: query.status,
        page: query.page,
        perPage: query.per_page,
      },
      actor,
    );
    return {
      data: result.materials.map((material) => toMaterialRecord(material)),
      total: result.total,
    };
  }

  async create(actor: Actor, input: WriteMaterialInput): Promise<MaterialRecord> {
    this.requireTeachingRole(actor);
    const courseId = requireObjectId(input.course_id);
    await this.requireCourseManager(actor, courseId);
    const content = await this.prepareContent(input.content, input.content_json);
    const now = new Date();
    const material: MaterialDocument = {
      _id: new ObjectId(),
      courseId,
      authorId: requireActorId(actor),
      title: input.title,
      description: input.description,
      ...content,
      ...(input.estimated_minutes !== undefined
        ? { estimatedMinutes: input.estimated_minutes }
        : {}),
      position: input.position,
      status: "draft",
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await this.repository.ensureIndexes();
      await this.repository.create(material, actor);
    } catch (error) {
      throw mapMaterialError(error);
    }
    return toMaterialRecord({
      ...material,
      courseName: await this.repository.findCourseName(courseId),
      attachments: [],
    });
  }

  async update(actor: Actor, id: string, input: WriteMaterialInput): Promise<MaterialRecord> {
    const materialId = requireObjectId(id);
    const current = await this.requireTeacherOwner(actor, materialId, input.course_id);
    const content = await this.prepareContent(input.content, input.content_json, materialId);
    const updated = await this.repository
      .updateDraft(
        materialId,
        {
          title: input.title,
          description: input.description,
          ...content,
          ...(!input.content_json ? { contentJson: null } : {}),
          ...(input.estimated_minutes !== undefined
            ? { estimatedMinutes: input.estimated_minutes }
            : {}),
          position: input.position,
        },
        actor,
        new Date(),
      )
      .catch((error: unknown) => {
        throw mapMaterialError(error);
      });
    const attachments = await this.repository.listAttachments([materialId]);
    return toMaterialRecord({
      ...updated,
      courseName: await this.repository.findCourseName(current.courseId),
      attachments,
    });
  }

  async publish(actor: Actor, id: string): Promise<void> {
    const materialId = requireObjectId(id);
    await this.requireTeacherOwner(actor, materialId);
    try {
      await this.repository.publish(materialId, actor, new Date());
    } catch (error) {
      throw mapMaterialError(error);
    }
  }

  async complete(actor: Actor, id: string): Promise<void> {
    if (actor.role !== "student") {
      throw new MaterialServiceError(
        403,
        "MATERIAL_PROGRESS_DENIED",
        "Progress materi hanya tersedia untuk siswa.",
      );
    }
    const material = await this.findOrThrow(requireObjectId(id));
    if (material.status !== "published") throw new MaterialNotFoundError();
    await this.requireCourseStudent(actor, material.courseId);
    try {
      await this.repository.ensureIndexes();
      await this.repository.complete(material._id, requireActorId(actor), new Date());
    } catch (error) {
      throw mapMaterialError(error);
    }
  }

  async uploadAttachment(
    actor: Actor,
    id: string,
    fileName: string,
    data: Buffer,
  ): Promise<MaterialAttachment> {
    this.requireTeachingRole(actor);
    const materialId = requireObjectId(id);
    await this.requireTeacherOwner(actor, materialId);
    const validated = validateMaterialAttachment(fileName, data);
    const checksumSha256 = createHash("sha256").update(data).digest("hex");
    const attachment: MaterialAttachmentDocument = {
      _id: new ObjectId(),
      materialId,
      fileName: validated.fileName,
      contentType: validated.contentType,
      sizeBytes: data.byteLength,
      checksumSha256,
      fileData: data,
      createdAt: new Date(),
    };

    try {
      await this.repository.ensureIndexes();
      return toAttachmentRecord(await this.repository.createAttachment(attachment, actor));
    } catch (error) {
      throw mapMaterialError(error);
    }
  }

  async deleteAttachment(
    actor: Actor,
    materialIdValue: string,
    attachmentIdValue: string,
  ): Promise<void> {
    this.requireTeachingRole(actor);
    const materialId = requireObjectId(materialIdValue);
    const attachmentId = requireObjectId(attachmentIdValue);
    const material = await this.requireTeacherOwner(actor, materialId);
    if (
      material.contentJson &&
      collectMaterialImageIds(material.contentJson).some((id) =>
        new ObjectId(id).equals(attachmentId),
      )
    ) {
      throw new MaterialServiceError(
        409,
        "MATERIAL_ATTACHMENT_IN_USE",
        "Lepaskan gambar dari konten materi sebelum menghapus lampirannya.",
      );
    }
    try {
      await this.repository.deleteAttachment(materialId, attachmentId, actor);
    } catch (error) {
      throw mapMaterialError(error);
    }
  }

  async getAttachment(
    actor: Actor,
    materialIdValue: string,
    attachmentIdValue: string,
  ): Promise<MaterialAttachmentDownload> {
    const materialId = requireObjectId(materialIdValue);
    const attachmentId = requireObjectId(attachmentIdValue);
    const material = await this.findOrThrow(materialId);

    if (actor.role === "student") {
      if (material.status !== "published") throw new MaterialNotFoundError();
      await this.requireCourseStudent(actor, material.courseId);
    } else if (TEACHING_ROLES.has(actor.role)) {
      await this.requireCourseManager(actor, material.courseId);
    } else {
      throw new MaterialServiceError(
        403,
        "MATERIAL_ATTACHMENT_READ_DENIED",
        "Kamu tidak memiliki izin untuk membuka lampiran ini.",
      );
    }

    const attachment = await this.repository.findAttachment(materialId, attachmentId);
    if (!attachment) throw new MaterialAttachmentNotFoundError();
    return {
      fileName: attachment.fileName,
      contentType: attachment.contentType,
      data: attachmentDataBuffer(attachment.fileData),
    };
  }

  private async requireTeacherOwner(
    actor: Actor,
    materialId: ObjectId,
    requestedCourseId?: string,
  ): Promise<MaterialDocument> {
    this.requireTeachingRole(actor);
    const material = await this.findOrThrow(materialId);
    if (requestedCourseId && requestedCourseId !== material.courseId.toHexString()) {
      throw new MaterialServiceError(
        409,
        "MATERIAL_COURSE_IMMUTABLE",
        "Course materi tidak dapat dipindahkan.",
      );
    }
    await this.requireCourseManager(actor, material.courseId);
    return material;
  }

  private async requireCourseManager(actor: Actor, courseId: ObjectId): Promise<void> {
    if (!(await this.repository.courseExists(courseId))) {
      throw new MaterialServiceError(404, "ACADEMIC_NOT_FOUND", "Course tidak ditemukan.");
    }
    if (
      TEACHING_ROLES.has(actor.role) &&
      (await this.repository.hasCourseRole(
        "courseTeachers",
        "teacherId",
        courseId,
        requireActorId(actor),
      ))
    ) {
      return;
    }
    throw new MaterialServiceError(
      403,
      "COURSE_ACCESS_DENIED",
      "Course tidak tersedia untuk akun ini.",
    );
  }

  private async requireCourseStudent(actor: Actor, courseId: ObjectId): Promise<void> {
    if (!(await this.repository.courseExists(courseId))) {
      throw new MaterialServiceError(404, "ACADEMIC_NOT_FOUND", "Course tidak ditemukan.");
    }
    if (
      actor.role === "student" &&
      (await this.repository.hasCourseRole(
        "courseStudents",
        "studentId",
        courseId,
        requireActorId(actor),
      ))
    ) {
      return;
    }
    throw new MaterialServiceError(
      403,
      "COURSE_ACCESS_DENIED",
      "Course tidak tersedia untuk akun ini.",
    );
  }

  private async findOrThrow(materialId: ObjectId): Promise<MaterialDocument> {
    const material = await this.repository.find(materialId);
    if (!material) throw new MaterialNotFoundError();
    return material;
  }

  private async prepareContent(
    legacyContent: string,
    contentJson?: MaterialContentDocument,
    materialId?: ObjectId,
  ): Promise<Pick<MaterialDocument, "content" | "contentJson">> {
    if (!contentJson) return { content: legacyContent };
    const parsed = materialContentSchema.safeParse(contentJson);
    if (!parsed.success) {
      throw new MaterialServiceError(
        400,
        "MATERIAL_CONTENT_INVALID",
        parsed.error.issues[0]?.message ?? "Konten materi tidak valid.",
      );
    }
    const safeContent = parsed.data;
    const attachmentIds = safeContent.blocks.flatMap((block) =>
      block.type === "image" ? [requireObjectId(block.attachment_id)] : [],
    );
    if (
      attachmentIds.length &&
      (!materialId ||
        !(await this.repository.imageAttachmentsBelongToMaterial(materialId, attachmentIds)))
    ) {
      throw new MaterialServiceError(
        400,
        "MATERIAL_IMAGE_REFERENCE_INVALID",
        "Gambar harus berasal dari lampiran gambar pada materi ini.",
      );
    }
    return { content: materialContentPlainText(safeContent), contentJson: safeContent };
  }

  private requireTeachingRole(actor: Actor): void {
    if (!TEACHING_ROLES.has(actor.role)) {
      throw new MaterialServiceError(
        403,
        "MATERIAL_WRITE_DENIED",
        "Hanya guru yang ditugaskan dapat mengelola materi.",
      );
    }
  }
}

function requireObjectId(value: string): ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value) || !ObjectId.isValid(value)) {
    throw new MaterialServiceError(400, "INVALID_ID", "ID data tidak valid.");
  }
  return new ObjectId(value);
}

function requireActorId(actor: Actor): ObjectId {
  if (!ObjectId.isValid(actor.id)) {
    throw new MaterialServiceError(401, "UNAUTHENTICATED", "Sesi akun tidak valid.");
  }
  return new ObjectId(actor.id);
}

function toMaterialRecord(
  material:
    | MaterialListDocument
    | (MaterialDocument & {
        courseName: string;
        attachments: MaterialAttachmentMetadata[];
        completedAt?: Date | null;
      }),
): MaterialRecord {
  return {
    id: material._id.toHexString(),
    course_id: material.courseId.toHexString(),
    course_name: material.courseName,
    author_id: material.authorId.toHexString(),
    title: material.title,
    description: material.description,
    content: material.content,
    ...(material.contentJson ? { content_json: material.contentJson } : {}),
    ...(material.estimatedMinutes !== undefined
      ? { estimated_minutes: material.estimatedMinutes }
      : {}),
    position: material.position,
    status: material.status,
    published_at: material.publishedAt?.toISOString() ?? null,
    ...(material.completedAt !== undefined
      ? { completed_at: material.completedAt?.toISOString() ?? null }
      : {}),
    created_at: material.createdAt.toISOString(),
    updated_at: material.updatedAt.toISOString(),
    attachments: material.attachments.map(toAttachmentRecord),
  };
}

function toAttachmentRecord(attachment: MaterialAttachmentMetadata): MaterialAttachment {
  return {
    id: attachment._id.toHexString(),
    file_name: attachment.fileName,
    content_type: attachment.contentType,
    size_bytes: attachment.sizeBytes,
    created_at: attachment.createdAt.toISOString(),
  };
}

function mapMaterialError(error: unknown): MaterialServiceError {
  if (error instanceof MaterialServiceError) return error;
  if (error instanceof MaterialNotFoundError) {
    return new MaterialServiceError(404, "MATERIAL_NOT_FOUND", "Materi tidak ditemukan.");
  }
  if (error instanceof MaterialLockedError) {
    return new MaterialServiceError(
      409,
      "MATERIAL_LOCKED",
      "Materi yang telah dipublikasikan tidak dapat diubah.",
    );
  }
  if (error instanceof MaterialAttachmentNotFoundError) {
    return new MaterialServiceError(
      404,
      "MATERIAL_ATTACHMENT_NOT_FOUND",
      "Lampiran materi tidak ditemukan.",
    );
  }
  if (error instanceof MaterialAttachmentLimitError) {
    return new MaterialServiceError(
      409,
      "MATERIAL_ATTACHMENT_LIMIT",
      "Lampiran materi maksimal 5 file dengan total ukuran 20 MiB.",
    );
  }
  if (error instanceof MaterialAttachmentInUseError) {
    return new MaterialServiceError(
      409,
      "MATERIAL_ATTACHMENT_IN_USE",
      "Lepaskan gambar dari konten materi sebelum menghapus lampirannya.",
    );
  }
  if (error instanceof MaterialImageReferenceInvalidError) {
    return new MaterialServiceError(
      400,
      "MATERIAL_IMAGE_REFERENCE_INVALID",
      "Gambar harus berasal dari lampiran gambar pada materi ini.",
    );
  }
  return new MaterialServiceError(
    500,
    "MATERIAL_OPERATION_FAILED",
    "Permintaan materi belum dapat diproses.",
  );
}
