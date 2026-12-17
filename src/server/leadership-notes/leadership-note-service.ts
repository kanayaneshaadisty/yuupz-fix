import "server-only";

import { ObjectId } from "mongodb";

import {
  canManageLeadershipNotes,
  type LeadershipNotesRole,
} from "@/features/leadership-notes/lib/access";
import type { LeadershipNoteInput } from "@/features/leadership-notes/schemas/leadership-note-schema";
import type { Actor } from "@/server/auth/get-actor";
import { LeadershipNoteServiceError } from "@/server/leadership-notes/leadership-note-errors";
import { LeadershipNoteRepository } from "@/server/leadership-notes/leadership-note-repository";

export class LeadershipNoteService {
  private readonly repository: LeadershipNoteRepository;

  constructor(repository: LeadershipNoteRepository) {
    this.repository = repository;
  }

  static async connect(): Promise<LeadershipNoteService> {
    return new LeadershipNoteService(await LeadershipNoteRepository.connect());
  }

  list(actor: Actor) {
    this.requireOwnerRole(actor);
    return this.repository.list(actor);
  }

  create(actor: Actor, input: LeadershipNoteInput) {
    this.requireOwnerRole(actor);
    return this.repository.create(actor, input);
  }

  async update(actor: Actor, idValue: string, input: LeadershipNoteInput) {
    this.requireOwnerRole(actor);
    const note = await this.repository.update(actor, this.parseId(idValue), input);
    if (!note) {
      throw new LeadershipNoteServiceError(404, "NOTE_NOT_FOUND", "Catatan tidak ditemukan.");
    }
    return note;
  }

  async delete(actor: Actor, idValue: string): Promise<void> {
    this.requireOwnerRole(actor);
    const deleted = await this.repository.delete(actor, this.parseId(idValue));
    if (!deleted) {
      throw new LeadershipNoteServiceError(404, "NOTE_NOT_FOUND", "Catatan tidak ditemukan.");
    }
  }

  private requireOwnerRole(
    actor: Actor,
  ): asserts actor is Actor & { role: LeadershipNotesRole } {
    if (!canManageLeadershipNotes(actor.role)) {
      throw new LeadershipNoteServiceError(
        403,
        "LEADERSHIP_NOTE_ACCESS_DENIED",
        "Catatan ini hanya tersedia untuk Kurikulum dan Kepala Sekolah.",
      );
    }
    if (!/^[a-f\d]{24}$/i.test(actor.id) || !ObjectId.isValid(actor.id)) {
      throw new LeadershipNoteServiceError(
        403,
        "LEADERSHIP_NOTE_ACCESS_DENIED",
        "Akun tidak memiliki identitas yang valid.",
      );
    }
  }

  private parseId(value: string): ObjectId {
    if (!/^[a-f\d]{24}$/i.test(value) || !ObjectId.isValid(value)) {
      throw new LeadershipNoteServiceError(400, "NOTE_ID_INVALID", "ID catatan tidak valid.");
    }
    return new ObjectId(value);
  }
}
