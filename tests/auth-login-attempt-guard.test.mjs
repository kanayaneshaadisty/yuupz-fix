import assert from "node:assert/strict";
import test from "node:test";

import {
  createLoginAttemptKey,
  LoginAttemptGuard,
  normalizeLoginIdentifier,
} from "../src/features/auth/lib/login-attempt-guard.ts";

class MemoryLoginAttemptStore {
  buckets = new Map();

  async consume(key, now, limit, windowMs) {
    const bucket = this.buckets.get(key);
    if (!bucket || now.getTime() - bucket.startedAt >= windowMs) {
      this.buckets.set(key, { count: 1, startedAt: now.getTime() });
      return true;
    }
    if (bucket.count >= limit) return false;
    bucket.count += 1;
    return true;
  }

  async reset(key) {
    this.buckets.delete(key);
  }
}

test("login attempt identifiers normalize consistently and are keyed with a secret HMAC", () => {
  assert.equal(normalizeLoginIdentifier("  SISWA.01 "), "siswa.01");
  assert.equal(
    createLoginAttemptKey("private-test-secret", "siswa.01"),
    createLoginAttemptKey("private-test-secret", "siswa.01"),
  );
  assert.notEqual(
    createLoginAttemptKey("private-test-secret", "siswa.01"),
    createLoginAttemptKey("another-secret", "siswa.01"),
  );
  assert.equal(
    createLoginAttemptKey("private-test-secret", "siswa.01").includes("siswa"),
    false,
  );
});

test("login attempts allow ten failures, block the next, and reopen after the five-minute window", async () => {
  const guard = new LoginAttemptGuard("private-test-secret", new MemoryLoginAttemptStore());
  const start = new Date("2026-12-02T00:00:00.000Z");

  for (let attempt = 0; attempt < 10; attempt += 1) {
    assert.equal(await guard.consume("NIS-1001", start), true);
  }
  assert.equal(await guard.consume(" nis-1001 ", start), false);
  assert.equal(await guard.consume("nis-1001", new Date(start.getTime() + 5 * 60_000)), true);
  assert.equal(await guard.consume("", start), true);
});

test("a successful sign-in can reset its normalized identifier bucket", async () => {
  const guard = new LoginAttemptGuard(
    "private-test-secret",
    new MemoryLoginAttemptStore(),
    1,
    60_000,
  );
  const now = new Date("2026-12-02T00:00:00.000Z");

  assert.equal(await guard.consume("STAFF-01", now), true);
  assert.equal(await guard.consume("staff-01", now), false);
  await guard.reset(" staff-01 ");
  assert.equal(await guard.consume("STAFF-01", now), true);
});
