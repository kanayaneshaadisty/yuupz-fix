import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "better-auth/crypto";

import {
  DEMO_STUDENT_NAMES,
  DEMO_TEACHER_NAMES,
  DEMO_PASSWORD,
  DEMO_USERS,
  practiceQuestionsForSubject,
} from "../src/server/seed/seed-fixtures.ts";
import { isDemoSeedingEnabled } from "../src/server/seed/seed-config.ts";
import { seedId } from "../src/server/seed/seed-ids.ts";

test("development demo seeding is on by default and can be disabled", () => {
  assert.equal(isDemoSeedingEnabled({ NODE_ENV: "development" }), true);
  assert.equal(
    isDemoSeedingEnabled({ NODE_ENV: "development", SEED_DEMO_DATA: "false" }),
    false,
  );
  assert.equal(isDemoSeedingEnabled({ NODE_ENV: "production" }), false);
});

test("demo seeding cannot be enabled outside development", () => {
  assert.throws(
    () => isDemoSeedingEnabled({ NODE_ENV: "production", SEED_DEMO_DATA: "true" }),
    /only be enabled when NODE_ENV=development/,
  );
  assert.throws(
    () => isDemoSeedingEnabled({ NODE_ENV: "test", SEED_DEMO_DATA: "true" }),
    /only be enabled when NODE_ENV=development/,
  );
  assert.throws(
    () => isDemoSeedingEnabled({ NODE_ENV: "development", SEED_DEMO_DATA: "sometimes" }),
    /must be either true or false/,
  );
});

test("the demo seed provides a small, synthetic roster across all active roles", () => {
  const countFor = (role) => DEMO_USERS.filter((user) => user.role === role).length;
  assert.deepEqual(
    {
      admin: countFor("admin"),
      teacher: countFor("teacher"),
      student: countFor("student"),
      headmaster: countFor("headmaster"),
      curriculum_coordinator: countFor("curriculum_coordinator"),
    },
    { admin: 1, teacher: 5, student: 25, headmaster: 1, curriculum_coordinator: 1 },
  );
  assert.equal(DEMO_TEACHER_NAMES.length, 5);
  assert.equal(DEMO_STUDENT_NAMES.length, 25);
  assert.deepEqual(
    DEMO_USERS.slice(0, 5).map((user) => user.identifier),
    ["admin", "guru", "siswa", "kepsek", "kurikulum"],
  );
  assert.deepEqual(
    DEMO_USERS.filter(
      (user) => user.role === "headmaster" || user.role === "curriculum_coordinator",
    ).map((user) => user.suffix),
    [9001, 9002],
  );
  assert.equal(new Set(DEMO_USERS.map((user) => user.identifier)).size, DEMO_USERS.length);
  assert.deepEqual(
    Array.from(
      { length: 5 },
      (_, classIndex) =>
        DEMO_USERS.filter((user) => user.role === "student" && user.classIndex === classIndex)
          .length,
    ),
    [5, 5, 5, 5, 5],
  );
  assert.equal(DEMO_PASSWORD, "12121212");
});

test("the shared demo password uses Better Auth's credential hash format", async () => {
  const hash = await hashPassword(DEMO_PASSWORD);
  assert.equal(await verifyPassword({ hash, password: DEMO_PASSWORD }), true);
  assert.equal(await verifyPassword({ hash, password: "not-the-demo-password" }), false);
});

test("each demo subject has practice quiz fixtures with valid answer keys", () => {
  for (const subject of ["PWEB", "MTK", "BIN", "BD", "BING"]) {
    const questions = practiceQuestionsForSubject(subject);
    assert.equal(questions.length, 5);
    assert.ok(questions.every((question) => question.options.length === 4));
    assert.ok(questions.every((question) => question.correct >= 0 && question.correct < 4));
  }
});

test("Mongo seed IDs are stable and valid ObjectIds", () => {
  assert.equal(seedId(100).toHexString(), "000000000000000000000064");
  assert.equal(seedId(100).toHexString(), seedId(100).toHexString());
  assert.throws(() => seedId(-1), /non-negative safe integers/);
});
