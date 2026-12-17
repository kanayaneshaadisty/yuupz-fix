import assert from "node:assert/strict";
import test from "node:test";

import {
  assertCanAssignStudents,
  assertCanManageAcademicStructure,
  assertCanReadAcademicStructure,
} from "../src/server/academics/academic-permissions.ts";
import { AcademicServiceError } from "../src/server/academics/academic-errors.ts";
import {
  assignMembersSchema,
  createAcademicYearSchema,
  createClassGroupSchema,
  createCourseSchema,
  updateAcademicYearSchema,
  updateClassGroupSchema,
  updateCourseSchema,
  updateSubjectSchema,
} from "../src/features/academics/schemas/academic-schemas.ts";

const id = "000000000000000000000101";

test("administrator and teacher can read the academic structure", () => {
  for (const role of ["admin", "teacher"])
    assert.doesNotThrow(() => assertCanReadAcademicStructure(role));
  for (const role of ["student", "headmaster", "curriculum_coordinator"]) {
    assert.throws(
      () => assertCanReadAcademicStructure(role),
      (error) =>
        error instanceof AcademicServiceError && error.code === "ACADEMIC_ACCESS_DENIED",
    );
  }
});

test("only administrator can change the structure or course enrollment", () => {
  assert.doesNotThrow(() => assertCanManageAcademicStructure("admin"));
  assert.doesNotThrow(() => assertCanAssignStudents("admin"));
  for (const role of ["teacher", "student", "headmaster", "curriculum_coordinator"]) {
    assert.throws(
      () => assertCanManageAcademicStructure(role),
      (error) =>
        error instanceof AcademicServiceError && error.code === "ACADEMIC_MANAGEMENT_DENIED",
    );
    assert.throws(
      () => assertCanAssignStudents(role),
      (error) =>
        error instanceof AcademicServiceError && error.code === "STUDENT_ASSIGNMENT_DENIED",
    );
  }
});

test("academic request schemas reject invalid dates, levels, and relation ids", () => {
  assert.equal(
    createAcademicYearSchema.safeParse({
      name: "  2026/2027 ",
      starts_on: "2026-07-01",
      ends_on: "2027-06-30",
      status: "active",
    }).success,
    true,
  );
  assert.equal(
    createAcademicYearSchema.safeParse({
      name: "2026/2027",
      starts_on: "2027-06-30",
      ends_on: "2026-07-01",
      status: "active",
    }).success,
    false,
  );
  assert.equal(
    createClassGroupSchema.safeParse({
      academic_year_id: id,
      name: "XII RPL 1",
      grade_level: 12,
    }).success,
    true,
  );
  assert.equal(
    createClassGroupSchema.safeParse({
      academic_year_id: id,
      name: "XIII RPL 1",
      grade_level: 13,
    }).success,
    false,
  );
  assert.equal(
    createCourseSchema.safeParse({
      academic_year_id: "invalid",
      class_group_id: id,
      subject_id: id,
      name: "Course",
    }).success,
    false,
  );
});

test("member replacement requires at least one unique valid user id", () => {
  assert.equal(assignMembersSchema.safeParse({ user_ids: [id] }).success, true);
  assert.equal(assignMembersSchema.safeParse({ user_ids: [] }).success, false);
  assert.equal(assignMembersSchema.safeParse({ user_ids: [id, id] }).success, false);
});

test("academic updates keep the same relation and validation constraints as creation", () => {
  assert.equal(
    updateAcademicYearSchema.safeParse({
      name: "2026/2027",
      starts_on: "2026-07-01",
      ends_on: "2027-06-30",
      status: "inactive",
    }).success,
    true,
  );
  assert.equal(
    updateClassGroupSchema.safeParse({
      academic_year_id: id,
      name: "XII RPL 1",
      grade_level: 12,
    }).success,
    true,
  );
  assert.equal(
    updateSubjectSchema.safeParse({ code: "MTK", name: "Matematika" }).success,
    true,
  );
  assert.equal(
    updateCourseSchema.safeParse({
      academic_year_id: id,
      class_group_id: id,
      subject_id: id,
      name: "Matematika XII",
      status: "inactive",
    }).success,
    true,
  );
  assert.equal(
    updateCourseSchema.safeParse({
      academic_year_id: id,
      class_group_id: id,
      subject_id: id,
      name: "Matematika XII",
      status: "pending",
    }).success,
    false,
  );
});
