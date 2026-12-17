import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import test from "node:test";

import { MongoMemoryReplSet } from "mongodb-memory-server";
import { MongoClient, ObjectId } from "mongodb";
import { LeadershipNoteRepository } from "../src/server/leadership-notes/leadership-note-repository.ts";
import { LeadershipNoteService } from "../src/server/leadership-notes/leadership-note-service.ts";

const mongoVersion = "8.2.6";
const systemBinary = path.join(
  homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-${process.arch}-${process.platform}-${mongoVersion}${process.platform === "win32" ? ".exe" : ""}`,
);

function actor(role) {
  return {
    id: new ObjectId().toHexString(),
    name: `Akun sintetis ${role}`,
    username: `fixture_${role}`,
    role,
    mustChangePassword: false,
  };
}

test(
  "personal notes support owner-scoped CRUD and reject other roles in a disposable replica set",
  { timeout: 120_000 },
  async (t) => {
    if (!existsSync(systemBinary)) {
      t.skip("Cached MongoDB 8.2.6 binary is unavailable; test will not download a binary.");
      return;
    }

    let replicaSet;
    let client;
    try {
      replicaSet = await MongoMemoryReplSet.create({
        replSet: { count: 1 },
        binary: { systemBinary },
      });
      client = new MongoClient(replicaSet.getUri());
      await client.connect();
      const database = client.db("yuupz_leadership_notes_test");
      const repository = new LeadershipNoteRepository(database);
      const service = new LeadershipNoteService(repository);
      const headmaster = actor("headmaster");
      const curriculum = actor("curriculum_coordinator");
      const student = actor("student");
      const admin = actor("admin");

      const headmasterNote = await service.create(headmaster, {
        title: "Tinjau hasil tugas",
        description: "Catatan sintetis.",
        status: "open",
      });
      const curriculumNote = await service.create(curriculum, {
        title: "Koordinasi mapel",
        description: "",
        status: "in_progress",
      });

      assert.equal((await service.list(headmaster)).length, 1);
      assert.equal((await service.list(curriculum)).length, 1);
      assert.equal((await service.list(headmaster))[0]?.title, "Tinjau hasil tugas");
      assert.equal(
        await repository.update(curriculum, new ObjectId(headmasterNote.id), {
          title: "Tidak boleh diubah",
          description: "",
          status: "done",
        }),
        null,
      );
      assert.equal(await repository.delete(curriculum, new ObjectId(headmasterNote.id)), false);

      const updated = await service.update(curriculum, curriculumNote.id, {
        title: "Koordinasi mapel",
        description: "Jadwalkan tindak lanjut.",
        status: "done",
      });
      assert.equal(updated.status, "done");
      await service.delete(curriculum, curriculumNote.id);
      assert.equal((await service.list(curriculum)).length, 0);
      assert.equal((await service.list(headmaster))[0]?.id, headmasterNote.id);

      assert.throws(
        () => service.list(student),
        (error) => error.status === 403,
      );
      assert.throws(
        () =>
          service.create(admin, {
            title: "Tidak diizinkan",
            description: "",
            status: "open",
          }),
        (error) => error.status === 403,
      );
      await assert.rejects(
        service.update(curriculum, headmasterNote.id, {
          title: "Bukan pemilik",
          description: "",
          status: "done",
        }),
        (error) => error.status === 404,
      );

      const auditRows = await database
        .collection("auditLogs")
        .find({ entityType: "leadership_note" })
        .toArray();
      assert.equal(auditRows.length, 4);
      assert.ok(
        auditRows.every(
          (row) => !("title" in row.metadata) && !("description" in row.metadata),
        ),
      );
    } finally {
      if (client) await client.close();
      if (replicaSet) await replicaSet.stop();
    }
  },
);
