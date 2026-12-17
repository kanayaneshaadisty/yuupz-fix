import assert from "node:assert/strict";
import test from "node:test";

import { ObjectId } from "mongodb";
import {
  canManageLeadershipNotes,
  leadershipNoteOwnerFilter,
} from "../src/features/leadership-notes/lib/access.ts";
import { leadershipNoteInputSchema } from "../src/features/leadership-notes/schemas/leadership-note-schema.ts";

test("only Kurikulum and Kepala Sekolah can use personal note routes", () => {
  assert.equal(canManageLeadershipNotes("curriculum_coordinator"), true);
  assert.equal(canManageLeadershipNotes("headmaster"), true);
  for (const role of ["admin", "teacher", "student"]) {
    assert.equal(canManageLeadershipNotes(role), false);
  }
});

test("note ownership query is restricted to one actor and role", () => {
  const ownerId = new ObjectId("000000000000000000000101");
  const filter = leadershipNoteOwnerFilter(ownerId, "headmaster");
  assert.deepEqual(filter, { ownerId, ownerRole: "headmaster" });
  assert.deepEqual(Object.keys(filter).sort(), ["ownerId", "ownerRole"]);
});

test("note schema trims and bounds plain text and rejects unrelated fields", () => {
  const result = leadershipNoteInputSchema.safeParse({
    title: "  Tinjau hasil tugas  ",
    description: "  Jadwalkan rapat bidang akademik.  ",
    status: "in_progress",
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.title, "Tinjau hasil tugas");
    assert.equal(result.data.description, "Jadwalkan rapat bidang akademik.");
  }
  assert.equal(leadershipNoteInputSchema.safeParse({ title: " " }).success, false);
  assert.equal(leadershipNoteInputSchema.safeParse({ title: "T".repeat(101) }).success, false);
  assert.equal(
    leadershipNoteInputSchema.safeParse({ title: "Valid", student_id: "x" }).success,
    false,
  );
  assert.equal(
    leadershipNoteInputSchema.safeParse({
      title: "Valid",
      description: "x".repeat(1201),
    }).success,
    false,
  );
});
