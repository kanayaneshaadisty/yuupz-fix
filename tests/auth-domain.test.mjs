import assert from "node:assert/strict";
import test from "node:test";

import { ROLES, isRole } from "../src/domain/identity/roles.ts";
import { changePasswordSchema } from "../src/features/auth/schemas/change-password-schema.ts";
import { signInSchema } from "../src/features/auth/schemas/sign-in-schema.ts";

test("the application recognizes five active roles and rejects retired role tokens", () => {
  assert.deepEqual(ROLES, [
    "admin",
    "teacher",
    "student",
    "headmaster",
    "curriculum_coordinator",
  ]);
  for (const role of ROLES) assert.equal(isRole(role), true);
  assert.equal(isRole("principal"), false);
  assert.equal(isRole("curriculum"), false);
  assert.equal(isRole("superadmin"), false);
  assert.equal(isRole("owner"), false);
  assert.equal(isRole(null), false);
});

test("sign-in accepts and trims a school identifier", () => {
  const result = signInSchema.safeParse({ identifier: "  Siswa_12  ", password: "secret" });
  assert.equal(result.success, true);
  assert.equal(result.data.identifier, "Siswa_12");
});

test("sign-in rejects a blank identifier", () => {
  assert.equal(
    signInSchema.safeParse({ identifier: "   ", password: "secret" }).success,
    false,
  );
});

test("password change requires a matching confirmation and an 8-character password", () => {
  const valid = changePasswordSchema.safeParse({
    currentPassword: "temporary",
    newPassword: "betterPass1",
    confirmation: "betterPass1",
  });
  const mismatch = changePasswordSchema.safeParse({
    currentPassword: "temporary",
    newPassword: "betterPass1",
    confirmation: "differentPass1",
  });
  const tooShort = changePasswordSchema.safeParse({
    currentPassword: "temporary",
    newPassword: "short",
    confirmation: "short",
  });
  assert.equal(valid.success, true);
  assert.equal(mismatch.success, false);
  assert.equal(tooShort.success, false);
});

test("password change enforces the UTF-8 byte limit", () => {
  const value = "�".repeat(37);
  assert.equal(
    changePasswordSchema.safeParse({
      currentPassword: "temporary",
      newPassword: value,
      confirmation: value,
    }).success,
    false,
  );
});
