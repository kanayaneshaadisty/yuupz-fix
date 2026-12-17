import assert from "node:assert/strict";
import test from "node:test";

import {
  assertCanCreateRole,
  assertCanManageTarget,
  resolveRoleFilter,
  visibleUserRoles,
} from "../src/server/users/user-permissions.ts";
import { UserServiceError } from "../src/server/users/user-errors.ts";
import {
  createUserSchema,
  resetUserCredentialSchema,
  updateUserSchema,
} from "../src/features/users/schemas/user-schemas.ts";

test("administrator directory lists the four roles it can provision and manage", () => {
  const managedRoles = ["teacher", "student", "headmaster", "curriculum_coordinator"];
  assert.deepEqual(visibleUserRoles("admin"), managedRoles);
  assert.deepEqual(visibleUserRoles("teacher"), []);
  assert.deepEqual(visibleUserRoles("student"), []);
  assert.deepEqual(visibleUserRoles("headmaster"), []);
  assert.deepEqual(visibleUserRoles("curriculum_coordinator"), []);
  assert.deepEqual(resolveRoleFilter("admin"), managedRoles);
  assert.deepEqual(resolveRoleFilter("admin", "teaching_staff"), ["teacher"]);
  assert.deepEqual(resolveRoleFilter("admin", "headmaster"), ["headmaster"]);
  assert.deepEqual(resolveRoleFilter("admin", "curriculum_coordinator"), [
    "curriculum_coordinator",
  ]);
  assert.throws(
    () => resolveRoleFilter("admin", "admin"),
    (error) => error instanceof UserServiceError && error.code === "ROLE_ACCESS_DENIED",
  );
  for (const legacyRole of ["principal", "curriculum", "superadmin"]) {
    assert.throws(
      () => resolveRoleFilter("admin", legacyRole),
      (error) => error instanceof UserServiceError && error.code === "ROLE_ACCESS_DENIED",
    );
  }
  assert.throws(
    () => resolveRoleFilter("teacher"),
    (error) => error instanceof UserServiceError && error.code === "USER_ACCESS_DENIED",
  );
});

test("administrator can create and manage only the four explicitly allowed account roles", () => {
  for (const role of ["teacher", "student", "headmaster", "curriculum_coordinator"]) {
    assert.doesNotThrow(() => assertCanCreateRole("admin", role));
    assert.doesNotThrow(() => assertCanManageTarget("admin", role));
  }
  assert.throws(
    () => assertCanCreateRole("admin", "admin"),
    (error) => error instanceof UserServiceError && error.code === "ROLE_ASSIGNMENT_DENIED",
  );
  assert.throws(
    () => assertCanManageTarget("admin", "admin"),
    (error) => error instanceof UserServiceError && error.code === "ACCOUNT_MANAGEMENT_DENIED",
  );
  for (const actorRole of ["teacher", "student", "headmaster", "curriculum_coordinator"]) {
    assert.throws(
      () => assertCanCreateRole(actorRole, "headmaster"),
      (error) => error instanceof UserServiceError && error.code === "ROLE_ASSIGNMENT_DENIED",
    );
    assert.throws(
      () => assertCanManageTarget(actorRole, "curriculum_coordinator"),
      (error) =>
        error instanceof UserServiceError && error.code === "ACCOUNT_MANAGEMENT_DENIED",
    );
  }
});

test("account schemas reject administrator creation and validate account updates", () => {
  assert.equal(
    createUserSchema.safeParse({
      identifier: "siswa.12",
      full_name: "Siswa Dua Belas",
      role: "student",
      temporary_password: "12345678",
    }).success,
    true,
  );
  assert.equal(
    createUserSchema.safeParse({
      identifier: "admin2",
      full_name: "Administrator",
      role: "admin",
      temporary_password: "12345678",
    }).success,
    false,
  );
  for (const role of ["headmaster", "curriculum_coordinator"]) {
    assert.equal(
      createUserSchema.safeParse({
        identifier: "demo_" + role,
        full_name: "Pengguna Demo",
        role,
        temporary_password: "12345678",
      }).success,
      true,
    );
  }
  assert.equal(
    createUserSchema.safeParse({
      identifier: "operator",
      full_name: "Operator",
      role: "principal",
      temporary_password: "12345678",
    }).success,
    false,
  );
  assert.equal(
    createUserSchema.safeParse({
      identifier: "operator",
      full_name: "Operator",
      role: "curriculum",
      temporary_password: "12345678",
    }).success,
    false,
  );
  assert.equal(updateUserSchema.safeParse({}).success, false);
  assert.equal(updateUserSchema.safeParse({ role: "headmaster" }).success, false);
  assert.equal(
    resetUserCredentialSchema.safeParse({ temporary_password: "short" }).success,
    false,
  );
});
