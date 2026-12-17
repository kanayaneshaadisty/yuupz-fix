import assert from "node:assert/strict";
import test from "node:test";

import {
  canAccessAnalytics,
  canAccessCourseLearning,
  canAccessGradeReport,
} from "../src/features/analytics/lib/analytics-access.ts";
import { gradeReportResult } from "../src/features/analytics/lib/grade-report.ts";
import { submissionListQuerySchema } from "../src/features/assignments/schemas/assignment-schemas.ts";

test("the three learning roles can read their data-backed dashboard", () => {
  for (const role of ["admin", "teacher", "student"])
    assert.equal(canAccessAnalytics(role), true);
  assert.equal(canAccessAnalytics("guest"), false);
});

test("Kepala Sekolah and Kurikulum only gain access to their role-specific reports", () => {
  for (const role of ["headmaster", "curriculum_coordinator"])
    assert.equal(canAccessAnalytics(role), false);
  assert.equal(canAccessGradeReport("headmaster"), true);
  assert.equal(canAccessGradeReport("curriculum_coordinator"), true);
  assert.equal(canAccessGradeReport("teacher"), true);
  for (const role of ["admin", "student", "guest"])
    assert.equal(canAccessGradeReport(role), false);
});

test("course learning summaries are limited to teachers", () => {
  assert.equal(canAccessCourseLearning("teacher"), true);
  for (const role of ["admin", "student", "headmaster", "curriculum_coordinator", "guest"])
    assert.equal(canAccessCourseLearning(role), false);
});

test("grade reports distinguish unsubmitted, awaiting, returned, zero, and scored work", () => {
  assert.deepEqual(gradeReportResult("assessment-1"), {
    assessment_id: "assessment-1",
    status: "not_submitted",
    score: null,
  });
  assert.equal(
    gradeReportResult("assessment-1", { status: "submitted", score: null }).status,
    "awaiting_grading",
  );
  assert.equal(
    gradeReportResult("assessment-1", { status: "returned", score: null }).status,
    "needs_revision",
  );
  assert.deepEqual(gradeReportResult("assessment-1", { status: "graded", score: 0 }), {
    assessment_id: "assessment-1",
    status: "graded",
    score: 0,
  });
  assert.deepEqual(gradeReportResult("assessment-1", { status: "graded", score: 85 }), {
    assessment_id: "assessment-1",
    status: "graded",
    score: 85,
  });
  assert.equal(
    gradeReportResult("assessment-1", { status: "graded", score: null }).status,
    "awaiting_grading",
  );
});

test("teacher grade actions use a canonical submission ID and validate an optional exact filter", () => {
  assert.deepEqual(
    gradeReportResult(
      "assessment-1",
      { id: "submission-1", status: "submitted", score: null },
      true,
    ),
    {
      assessment_id: "assessment-1",
      status: "awaiting_grading",
      score: null,
      submission_id: "submission-1",
    },
  );
  assert.equal(
    Object.hasOwn(
      gradeReportResult("assessment-1", { id: "submission-1", status: "submitted" }),
      "submission_id",
    ),
    false,
  );
  assert.equal(
    submissionListQuerySchema.safeParse({ submission_id: "0123456789abcdef01234567" }).success,
    true,
  );
  assert.equal(
    submissionListQuerySchema.safeParse({ submission_id: "not-an-id" }).success,
    false,
  );
});
