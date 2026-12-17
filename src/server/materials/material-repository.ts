import "server-only";

import { Binary, ObjectId, type ClientSession, type Db, type Document } from "mongodb";

import type { Actor } from "@/server/auth/get-actor";
import type { MaterialContentDocument } from "@/features/materials/types/material-content";
import { getMongoDatabase } from "@/server/database/mongo";
import { MATERIAL_ATTACHMENT_LIMITS } from "@/features/materials/constants/material-limits";
import {
  MaterialAttachmentLimitError,
  MaterialAttachmentInUseError,
  MaterialAttachmentNotFoundError,
  MaterialImageReferenceInvalidError,
  MaterialLockedError,
  MaterialNotFoundError,
} from "@/server/materials/material-errors";

export type MaterialDocument = {
  _id: ObjectId;
  courseId: ObjectId;
  authorId: ObjectId;
  title: string;
  description: string;
  content: string;
  contentJson?: MaterialContentDocument;
  estimatedMinutes?: number;
  position: number;
  status: "draft" | "published";
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MaterialAttachmentDocument = {
  _id: ObjectId;
  materialId: ObjectId;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  checksumSha256: string;
  fileData: Buffer | Binary;
  createdAt: Date;
};

export type MaterialAttachmentMetadata = Omit<MaterialAttachmentDocument, "fileData">;

export type MaterialListFilters = {
  courseId?: ObjectId;
  search: string;
  status?: "draft" | "published";
  page: number;
  perPage: number;
};

type MaterialAggregate = MaterialDocument & { course: { _id: ObjectId; name: string } };
export type MaterialListDocument = MaterialDocument & {
  courseName: string;
  attachments: MaterialAttachmentMetadata[];
  completedAt?: Date | null;
};
type ProgressDocument = { materialId: ObjectId; studentId: ObjectId; completedAt: Date };
type MembershipDocument = { courseId: ObjectId; teacherId?: ObjectId; studentId?: ObjectId };

export class MaterialRepository {
  constructor(private readonly database: Db) {}

  static async connect(): Promise<MaterialRepository> {
    return new MaterialRepository(await getMongoDatabase());
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.database
        .collection<MaterialDocument>("courseMaterials")
        .createIndex(
          { courseId: 1, status: 1, position: 1, createdAt: 1 },
          { name: "course_materials_course_status_position_idx" },
        ),
      this.database
        .collection<MaterialAttachmentDocument>("courseMaterialAttachments")
        .createIndex(
          { materialId: 1, checksumSha256: 1 },
          { unique: true, name: "material_attachment_checksum_uidx" },
        ),
      this.database
        .collection<MaterialAttachmentDocument>("courseMaterialAttachments")
        .createIndex(
          { materialId: 1, createdAt: 1, _id: 1 },
          { name: "material_attachments_idx" },
        ),
      this.database
        .collection<ProgressDocument>("materialProgress")
        .createIndex(
          { materialId: 1, studentId: 1 },
          { unique: true, name: "material_progress_student_uidx" },
        ),
      this.database
        .collection<ProgressDocument>("materialProgress")
        .createIndex(
          { studentId: 1, completedAt: -1 },
          { name: "student_material_progress_idx" },
        ),
    ]);
  }

  async courseExists(courseId: ObjectId): Promise<boolean> {
    return (
      (await this.database
        .collection("courses")
        .countDocuments({ _id: courseId }, { limit: 1 })) > 0
    );
  }

  async hasCourseRole(
    collectionName: "courseTeachers" | "courseStudents",
    userField: "teacherId" | "studentId",
    courseId: ObjectId,
    userId: ObjectId,
  ): Promise<boolean> {
    const membership = await this.database
      .collection<MembershipDocument>(collectionName)
      .findOne({ courseId, [userField]: userId }, { projection: { _id: 1 } });
    return Boolean(membership);
  }

  async create(material: MaterialDocument, actor: Actor): Promise<void> {
    await this.transaction(async (session) => {
      await this.database.collection<MaterialDocument>("courseMaterials").insertOne(material, {
        session,
      });
      await this.recordAudit(actor, "material.created", material._id, session);
    });
  }

  async find(materialId: ObjectId): Promise<MaterialDocument | null> {
    return this.database
      .collection<MaterialDocument>("courseMaterials")
      .findOne({ _id: materialId });
  }

  async findCourseName(courseId: ObjectId): Promise<string> {
    const course = await this.database
      .collection<{ _id: ObjectId; name: string }>("courses")
      .findOne({ _id: courseId }, { projection: { name: 1 } });
    return course?.name ?? "";
  }

  async list(
    filters: MaterialListFilters,
    actor: Actor,
  ): Promise<{ materials: MaterialListDocument[]; total: number }> {
    const filter: Document = {};
    if (filters.courseId) filter.courseId = filters.courseId;
    if (filters.status) filter.status = filters.status;
    if (actor.role === "student") filter.status = "published";

    if (actor.role === "teacher") {
      const memberships = await this.database
        .collection<MembershipDocument>("courseTeachers")
        .find({ teacherId: new ObjectId(actor.id) }, { projection: { courseId: 1 } })
        .toArray();
      filter.courseId = filters.courseId ?? {
        $in: memberships.map((membership) => membership.courseId),
      };
    } else if (actor.role === "student") {
      const memberships = await this.database
        .collection<MembershipDocument>("courseStudents")
        .find({ studentId: new ObjectId(actor.id) }, { projection: { courseId: 1 } })
        .toArray();
      filter.courseId = filters.courseId ?? {
        $in: memberships.map((membership) => membership.courseId),
      };
    }

    if (filters.search) {
      const expression = new RegExp(escapeRegularExpression(filters.search), "i");
      filter.$or = [{ title: expression }, { description: expression }];
    }

    const [result] = await this.database
      .collection<MaterialDocument>("courseMaterials")
      .aggregate<{
        materials: MaterialAggregate[];
        count: { total: number }[];
      }>([
        { $match: filter },
        {
          $lookup: {
            from: "courses",
            localField: "courseId",
            foreignField: "_id",
            as: "course",
          },
        },
        { $unwind: "$course" },
        { $sort: { "course.name": 1, position: 1, createdAt: 1, _id: 1 } },
        {
          $facet: {
            materials: [
              { $skip: (filters.page - 1) * filters.perPage },
              { $limit: filters.perPage },
            ],
            count: [{ $count: "total" }],
          },
        },
      ])
      .toArray();

    const materialRows = result?.materials ?? [];
    const materialIds = materialRows.map((material) => material._id);
    const attachments = await this.listAttachments(materialIds);
    const byMaterial = groupAttachments(attachments);
    const materials: MaterialListDocument[] = materialRows.map((material) => ({
      ...withoutCourse(material),
      courseName: material.course.name,
      attachments: byMaterial.get(material._id.toHexString()) ?? [],
    }));
    const total = result?.count[0]?.total ?? 0;

    if (actor.role !== "student" || materialIds.length === 0) {
      return { materials, total };
    }

    const progress = await this.database
      .collection<ProgressDocument>("materialProgress")
      .find({ materialId: { $in: materialIds }, studentId: new ObjectId(actor.id) })
      .toArray();
    const completed = new Map(
      progress.map((entry) => [entry.materialId.toHexString(), entry.completedAt]),
    );
    return {
      materials: materials.map((material) => ({
        ...material,
        completedAt: completed.get(material._id.toHexString()) ?? null,
      })),
      total,
    };
  }

  async updateDraft(
    materialId: ObjectId,
    input: Pick<
      MaterialDocument,
      "title" | "description" | "content" | "estimatedMinutes" | "position"
    > & {
      contentJson?: MaterialContentDocument | null;
    },
    actor: Actor,
    now: Date,
  ): Promise<MaterialDocument> {
    return this.transaction(async (session) => {
      const { contentJson, ...fields } = input;
      if (contentJson) {
        const imageIds = contentJson.blocks.flatMap((block) =>
          block.type === "image" ? [new ObjectId(block.attachment_id)] : [],
        );
        if (!(await this.imageAttachmentsBelongToMaterial(materialId, imageIds, session))) {
          throw new MaterialImageReferenceInvalidError();
        }
      }
      const updated = await this.database
        .collection<MaterialDocument>("courseMaterials")
        .findOneAndUpdate(
          { _id: materialId, status: "draft" },
          {
            $set: {
              ...fields,
              ...(contentJson ? { contentJson } : {}),
              updatedAt: now,
            },
            ...(contentJson === null ? { $unset: { contentJson: "" } } : {}),
          },
          { returnDocument: "after", session },
        );
      if (!updated) {
        const exists = await this.database
          .collection<MaterialDocument>("courseMaterials")
          .countDocuments({ _id: materialId }, { session, limit: 1 });
        if (!exists) throw new MaterialNotFoundError();
        throw new MaterialLockedError();
      }
      await this.recordAudit(actor, "material.updated", materialId, session);
      return updated;
    });
  }

  async imageAttachmentsBelongToMaterial(
    materialId: ObjectId,
    attachmentIds: ObjectId[],
    session?: ClientSession,
  ): Promise<boolean> {
    if (!attachmentIds.length) return true;
    const matches = await this.database
      .collection<MaterialAttachmentDocument>("courseMaterialAttachments")
      .find(
        { _id: { $in: attachmentIds }, materialId, contentType: /^image\// },
        session ? { session } : undefined,
      )
      .project({ _id: 1 })
      .toArray();
    return matches.length === new Set(attachmentIds.map((id) => id.toHexString())).size;
  }

  async publish(materialId: ObjectId, actor: Actor, now: Date): Promise<void> {
    await this.transaction(async (session) => {
      const result = await this.database
        .collection<MaterialDocument>("courseMaterials")
        .updateOne(
          { _id: materialId, status: "draft" },
          { $set: { status: "published", publishedAt: now, updatedAt: now } },
          { session },
        );
      if (!result.matchedCount) await this.throwMaterialState(materialId, session);
      await this.recordAudit(actor, "material.published", materialId, session);
    });
  }

  async complete(materialId: ObjectId, studentId: ObjectId, now: Date): Promise<void> {
    await this.database
      .collection<ProgressDocument>("materialProgress")
      .updateOne(
        { materialId, studentId },
        { $set: { completedAt: now }, $setOnInsert: { materialId, studentId } },
        { upsert: true },
      );
  }

  async listAttachments(materialIds: ObjectId[]): Promise<MaterialAttachmentMetadata[]> {
    if (!materialIds.length) return [];
    return this.database
      .collection<MaterialAttachmentDocument>("courseMaterialAttachments")
      .find({ materialId: { $in: materialIds } })
      .project<MaterialAttachmentMetadata>({
        _id: 1,
        materialId: 1,
        fileName: 1,
        contentType: 1,
        sizeBytes: 1,
        checksumSha256: 1,
        createdAt: 1,
      })
      .sort({ createdAt: 1, _id: 1 })
      .toArray();
  }

  async createAttachment(
    attachment: MaterialAttachmentDocument,
    actor: Actor,
  ): Promise<MaterialAttachmentMetadata> {
    return this.transaction(async (session) => {
      await this.lockDraft(attachment.materialId, session);
      const collection = this.database.collection<MaterialAttachmentDocument>(
        "courseMaterialAttachments",
      );
      const existing = await collection.findOne<MaterialAttachmentMetadata>(
        { materialId: attachment.materialId, checksumSha256: attachment.checksumSha256 },
        {
          projection: {
            _id: 1,
            materialId: 1,
            fileName: 1,
            contentType: 1,
            sizeBytes: 1,
            checksumSha256: 1,
            createdAt: 1,
          },
          session,
        },
      );
      if (existing) return existing;

      const current = await collection
        .find({ materialId: attachment.materialId }, { projection: { sizeBytes: 1 }, session })
        .toArray();
      const currentBytes = current.reduce((total, item) => total + item.sizeBytes, 0);
      if (
        current.length >= MATERIAL_ATTACHMENT_LIMITS.countPerMaterial ||
        currentBytes + attachment.sizeBytes > MATERIAL_ATTACHMENT_LIMITS.bytesPerMaterial
      ) {
        throw new MaterialAttachmentLimitError();
      }

      await collection.insertOne(attachment, { session });
      await this.recordAudit(
        actor,
        "material.attachment.uploaded",
        attachment.materialId,
        session,
      );
      return attachmentMetadata(attachment);
    });
  }

  async findAttachment(
    materialId: ObjectId,
    attachmentId: ObjectId,
  ): Promise<MaterialAttachmentDocument | null> {
    return this.database
      .collection<MaterialAttachmentDocument>("courseMaterialAttachments")
      .findOne({ _id: attachmentId, materialId });
  }

  async deleteAttachment(
    materialId: ObjectId,
    attachmentId: ObjectId,
    actor: Actor,
  ): Promise<void> {
    await this.transaction(async (session) => {
      await this.lockDraft(materialId, session);
      const material = await this.database
        .collection<MaterialDocument>("courseMaterials")
        .findOne({ _id: materialId }, { session, projection: { contentJson: 1 } });
      if (
        material?.contentJson?.blocks.some(
          (block) =>
            block.type === "image" && new ObjectId(block.attachment_id).equals(attachmentId),
        )
      ) {
        throw new MaterialAttachmentInUseError();
      }
      const result = await this.database
        .collection<MaterialAttachmentDocument>("courseMaterialAttachments")
        .deleteOne({ _id: attachmentId, materialId }, { session });
      if (!result.deletedCount) throw new MaterialAttachmentNotFoundError();
      await this.recordAudit(actor, "material.attachment.deleted", materialId, session);
    });
  }

  private async lockDraft(materialId: ObjectId, session: ClientSession): Promise<void> {
    const result = await this.database
      .collection<MaterialDocument>("courseMaterials")
      .updateOne(
        { _id: materialId, status: "draft" },
        { $inc: { attachmentRevision: 1 } },
        { session },
      );
    if (!result.matchedCount) await this.throwMaterialState(materialId, session);
  }

  private async throwMaterialState(
    materialId: ObjectId,
    session: ClientSession,
  ): Promise<never> {
    const exists = await this.database
      .collection<MaterialDocument>("courseMaterials")
      .countDocuments({ _id: materialId }, { session, limit: 1 });
    if (!exists) throw new MaterialNotFoundError();
    throw new MaterialLockedError();
  }

  private async transaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = this.database.client.startSession();
    try {
      return await session.withTransaction(() => operation(session));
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
    await this.database.collection<Document>("auditLogs").insertOne(
      {
        _id: new ObjectId(),
        actorId: new ObjectId(actor.id),
        action,
        entityType: "material",
        entityId,
        createdAt: new Date(),
      },
      { session },
    );
  }
}

function escapeRegularExpression(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function withoutCourse(material: MaterialAggregate): MaterialDocument {
  const record = { ...material } as Partial<MaterialAggregate>;
  delete record.course;
  return record as MaterialDocument;
}

function groupAttachments(
  attachments: MaterialAttachmentMetadata[],
): Map<string, MaterialAttachmentMetadata[]> {
  const grouped = new Map<string, MaterialAttachmentMetadata[]>();
  for (const attachment of attachments) {
    const key = attachment.materialId.toHexString();
    grouped.set(key, [...(grouped.get(key) ?? []), attachment]);
  }
  return grouped;
}

function attachmentMetadata(
  attachment: MaterialAttachmentDocument,
): MaterialAttachmentMetadata {
  return {
    _id: attachment._id,
    materialId: attachment.materialId,
    fileName: attachment.fileName,
    contentType: attachment.contentType,
    sizeBytes: attachment.sizeBytes,
    checksumSha256: attachment.checksumSha256,
    createdAt: attachment.createdAt,
  };
}

export function attachmentDataBuffer(data: Buffer | Binary): Buffer {
  return Buffer.isBuffer(data) ? data : Buffer.from(data.value());
}
