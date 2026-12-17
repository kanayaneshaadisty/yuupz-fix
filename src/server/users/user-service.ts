import "server-only";

import { hashPassword } from "better-auth/crypto";
import { ObjectId, type Document } from "mongodb";

import { isRole, type Role } from "@/domain/identity/roles";
import type {
  CreateUserInput,
  ResetUserCredentialInput,
  UpdateUserInput,
  UserListQuery,
} from "@/features/users/schemas/user-schemas";
import type { UserRecord } from "@/features/users/types/user";
import { MAX_USER_IMPORT_ROWS } from "@/features/users/lib/user-workbook-constants";
import type { Actor } from "@/server/auth/get-actor";
import {
  UserRepository,
  type UserDocument,
  type UserExportDocument,
} from "@/server/users/user-repository";
import { UserServiceError, duplicateIdentifierError } from "@/server/users/user-errors";
import {
  assertCanCreateRole,
  assertCanManageTarget,
  assertUserDirectoryAccess,
  resolveRoleFilter,
} from "@/server/users/user-permissions";

function requireObjectId(value: string): ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value) || !ObjectId.isValid(value)) {
    throw new UserServiceError(400, "INVALID_USER_ID", "ID pengguna tidak valid.");
  }
  return new ObjectId(value);
}

function normalizeIdentifier(value: string): string {
  return value.trim().toLowerCase();
}

function toUserRecord(user: UserDocument): UserRecord {
  return {
    id: user._id.toHexString(),
    identifier: user.username,
    full_name: user.name,
    role: user.role,
    status: user.status,
    must_change_password: user.mustChangePassword,
    created_at: user.createdAt.toISOString(),
    updated_at: user.updatedAt.toISOString(),
  };
}

function toUserServiceError(error: unknown): never {
  if (error instanceof UserServiceError) throw error;
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11_000) {
    throw duplicateIdentifierError();
  }
  throw new UserServiceError(
    500,
    "USER_OPERATION_FAILED",
    "Permintaan akun belum dapat diproses.",
  );
}

function requireRole(value: string): Role {
  if (isRole(value)) return value;
  throw new UserServiceError(400, "INVALID_ROLE", "Role yang dipilih tidak valid.");
}

function requireTarget(user: UserDocument | null): UserDocument {
  if (!user) throw new UserServiceError(404, "USER_NOT_FOUND", "Pengguna tidak ditemukan.");
  return user;
}

function emailForIdentifier(identifier: string): string {
  return `${identifier}@accounts.yuupz.invalid`;
}

export class UserService {
  constructor(private readonly repository: UserRepository) {}

  static async connect(): Promise<UserService> {
    return new UserService(await UserRepository.connect());
  }

  async list(
    actor: Actor,
    query: UserListQuery,
  ): Promise<{ users: UserRecord[]; total: number }> {
    assertUserDirectoryAccess(actor.role);
    const roleFilter = query.role;
    if (roleFilter && roleFilter !== "teaching_staff" && !isRole(roleFilter)) {
      throw new UserServiceError(400, "INVALID_ROLE_FILTER", "Filter role tidak valid.");
    }

    try {
      const roles = resolveRoleFilter(actor.role, roleFilter);
      const result = await this.repository.list(roles, query);
      return { users: result.users.map(toUserRecord), total: result.total };
    } catch (error) {
      toUserServiceError(error);
    }
  }

  async exportList(
    actor: Actor,
    query: Pick<UserListQuery, "role" | "search">,
  ): Promise<UserExportDocument[]> {
    assertUserDirectoryAccess(actor.role);
    if (query.role && query.role !== "teaching_staff" && !isRole(query.role)) {
      throw new UserServiceError(400, "INVALID_ROLE_FILTER", "Filter role tidak valid.");
    }

    try {
      const roles = resolveRoleFilter(actor.role, query.role);
      const users = await this.repository.listForExport(roles, query.search);
      if (users.length > 10_000) {
        throw new UserServiceError(
          413,
          "USER_EXPORT_TOO_LARGE",
          "Ekspor dibatasi sampai 10.000 akun. Persempit pencarian atau filter role.",
        );
      }
      return users;
    } catch (error) {
      toUserServiceError(error);
    }
  }

  async importMany(
    actor: Actor,
    rows: { row_number: number; input: CreateUserInput }[],
  ): Promise<{ created_count: number }> {
    assertUserDirectoryAccess(actor.role);
    if (!rows.length || rows.length > MAX_USER_IMPORT_ROWS) {
      throw new UserServiceError(
        422,
        "USER_IMPORT_ROW_LIMIT",
        `Impor harus berisi 1 sampai ${MAX_USER_IMPORT_ROWS} akun.`,
      );
    }

    const prepared = rows.map(({ row_number, input }) => {
      const role = requireRole(input.role);
      assertCanCreateRole(actor.role, role);
      const identifier = normalizeIdentifier(input.identifier);
      const userId = new ObjectId();
      return {
        row_number,
        identifier,
        email: emailForIdentifier(identifier),
        password: input.temporary_password,
        user: {
          _id: userId,
          name: input.full_name.trim(),
          email: emailForIdentifier(identifier),
          emailVerified: false,
          username: identifier,
          role,
          status: "active" as const,
          mustChangePassword: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        } satisfies UserDocument,
      };
    });

    const duplicateRows = new Set<number>();
    const seenIdentifiers = new Set<string>();
    for (const row of prepared) {
      if (seenIdentifiers.has(row.identifier)) duplicateRows.add(row.row_number);
      seenIdentifiers.add(row.identifier);
    }
    if (duplicateRows.size) {
      throw new UserServiceError(
        422,
        "USER_IMPORT_DUPLICATE_IDENTIFIER",
        [...duplicateRows].map((row) => `Baris ${row}: identitas duplikat.`).join("\n"),
      );
    }

    const passwordHashes = new Map<number, string>();
    for (let index = 0; index < prepared.length; index += 4) {
      const batch = prepared.slice(index, index + 4);
      const hashes = await Promise.all(batch.map((row) => hashPassword(row.password)));
      batch.forEach((row, batchIndex) =>
        passwordHashes.set(row.row_number, hashes[batchIndex]!),
      );
    }

    try {
      await this.repository.ensureIndexes();
      const outcome = await this.repository.transaction(async (session) => {
        await this.repository.lockIdentityChanges(session);
        const conflicts: string[] = [];
        for (const row of prepared) {
          if (
            await this.repository.findIdentifierConflict(
              row.identifier,
              row.email,
              row.user._id,
              session,
            )
          ) {
            conflicts.push(`Baris ${row.row_number}: identitas sudah digunakan.`);
          }
        }
        if (conflicts.length) return { conflicts };

        for (const row of prepared) {
          await this.repository.insertUser(row.user, session);
          await this.repository.insertCredentialAccount(
            row.user._id,
            passwordHashes.get(row.row_number)!,
            row.user.createdAt,
            session,
          );
          await this.repository.recordAudit(actor, "user.created", row.user._id, session, {
            role: row.user.role,
            source: "workbook_import",
          });
        }
        return { conflicts: [] };
      });

      if (outcome.conflicts.length) {
        throw new UserServiceError(409, "USER_IMPORT_CONFLICT", outcome.conflicts.join("\n"));
      }
      return { created_count: prepared.length };
    } catch (error) {
      if (error instanceof UserServiceError) throw error;
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11_000
      ) {
        throw new UserServiceError(
          409,
          "USER_IMPORT_CONFLICT",
          "Ada identitas yang baru saja digunakan. Tidak ada akun dari workbook yang disimpan; periksa kembali identitasnya.",
        );
      }
      toUserServiceError(error);
    }
  }

  async create(actor: Actor, input: CreateUserInput): Promise<UserRecord> {
    assertUserDirectoryAccess(actor.role);
    const role = requireRole(input.role);
    assertCanCreateRole(actor.role, role);
    const identifier = normalizeIdentifier(input.identifier);
    const email = emailForIdentifier(identifier);
    const now = new Date();
    const userId = new ObjectId();
    const passwordHash = await hashPassword(input.temporary_password);

    try {
      await this.repository.ensureIndexes();
      const created = await this.repository.transaction(async (session) => {
        const conflict = await this.repository.findIdentifierConflict(
          identifier,
          email,
          userId,
          session,
        );
        if (conflict) throw duplicateIdentifierError();

        const user: UserDocument = {
          _id: userId,
          name: input.full_name.trim(),
          email,
          emailVerified: false,
          username: identifier,
          role,
          status: "active",
          mustChangePassword: true,
          createdAt: now,
          updatedAt: now,
        };
        await this.repository.insertUser(user, session);
        await this.repository.insertCredentialAccount(userId, passwordHash, now, session);
        await this.repository.recordAudit(actor, "user.created", userId, session, { role });
        return user;
      });

      return toUserRecord(created);
    } catch (error) {
      toUserServiceError(error);
    }
  }

  async update(actor: Actor, id: string, input: UpdateUserInput): Promise<UserRecord> {
    assertUserDirectoryAccess(actor.role);
    const userId = requireObjectId(id);
    const now = new Date();

    try {
      await this.repository.ensureIndexes();
      const updated = await this.repository.transaction(async (session) => {
        await this.repository.lockIdentityChanges(session);
        const target = requireTarget(await this.repository.findById(userId, session));
        assertCanManageTarget(actor.role, target.role);

        if (actor.id === id && input.status === "inactive") {
          throw new UserServiceError(
            409,
            "SELF_DEACTIVATION_DENIED",
            "Akun sendiri tidak dapat dinonaktifkan.",
          );
        }
        const updates: Document = {};
        if (input.identifier !== undefined) {
          const identifier = normalizeIdentifier(input.identifier);
          const email = emailForIdentifier(identifier);
          if (
            await this.repository.findIdentifierConflict(identifier, email, userId, session)
          ) {
            throw duplicateIdentifierError();
          }
          updates.username = identifier;
          updates.email = email;
        }
        if (input.full_name !== undefined) updates.name = input.full_name.trim();
        if (input.status !== undefined) updates.status = input.status;

        const saved = await this.repository.updateUser(userId, updates, now, session);
        const result = requireTarget(saved);
        if (input.status === "inactive") await this.repository.revokeSessions(userId, session);
        await this.repository.recordAudit(actor, "user.updated", userId, session, {
          status: input.status ?? "",
        });
        return result;
      });

      return toUserRecord(updated);
    } catch (error) {
      toUserServiceError(error);
    }
  }

  async resetCredential(
    actor: Actor,
    id: string,
    input: ResetUserCredentialInput,
  ): Promise<void> {
    assertUserDirectoryAccess(actor.role);
    const userId = requireObjectId(id);
    const passwordHash = await hashPassword(input.temporary_password);
    const now = new Date();

    try {
      await this.repository.ensureIndexes();
      await this.repository.transaction(async (session) => {
        await this.repository.lockIdentityChanges(session);
        const target = requireTarget(await this.repository.findById(userId, session));
        assertCanManageTarget(actor.role, target.role);
        const hasCredential = await this.repository.updateCredentialPassword(
          userId,
          passwordHash,
          now,
          session,
        );
        if (!hasCredential) {
          throw new UserServiceError(
            409,
            "CREDENTIAL_NOT_FOUND",
            "Pengguna belum memiliki credential untuk direset.",
          );
        }
        await this.repository.updateUser(userId, { mustChangePassword: true }, now, session);
        await this.repository.revokeSessions(userId, session);
        await this.repository.recordAudit(actor, "user.credential_reset", userId, session);
      });
    } catch (error) {
      toUserServiceError(error);
    }
  }
}
