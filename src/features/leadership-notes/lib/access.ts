import type { Role } from "@/domain/identity/roles";
import type { ObjectId } from "mongodb";

export type LeadershipNotesRole = Extract<Role, "headmaster" | "curriculum_coordinator">;

export function canManageLeadershipNotes(role: Role): role is LeadershipNotesRole {
  return role === "headmaster" || role === "curriculum_coordinator";
}

export function leadershipNoteOwnerFilter(ownerId: ObjectId, ownerRole: LeadershipNotesRole) {
  return { ownerId, ownerRole };
}
