import assert from "node:assert/strict";
import test from "node:test";

import {
  assignmentListQuerySchema,
  gradeSubmissionSchema,
  returnSubmissionSchema,
  submitAssignmentSchema,
  submitAssignmentFieldsSchema,
  submissionListQuerySchema,
  writeAssignmentSchema,
} from "../src/features/assignments/schemas/assignment-schemas.ts";
import { safeSubmissionAttachmentUrl } from "../src/features/assignments/lib/submission-url.ts";

const courseId = "000000000000000000000102";
const validAssignment = {
  course_id: courseId,
  title: "  Esai refleksi  ",
  instructions: "Buat ringkasan dan jelaskan alasannya.",
  due_at: "2026-12-20T10:00:00+07:00",
  max_score: "100",
};

test("assignment create and list schemas enforce LMS limits", () => {
  const parsed = writeAssignmentSchema.safeParse(validAssignment);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.title, "Esai refleksi");
    assert.equal(parsed.data.max_score, 100);
  }

  const rubric = [
    { id: "analysis", title: "Analisis", description: "Alasan jelas", max_score: 60 },
    { id: "result", title: "Hasil", description: "Jawaban tepat", max_score: 40 },
  ];
  const parsedWithRubric = writeAssignmentSchema.safeParse({
    ...validAssignment,
    rubric,
  });
  assert.equal(parsedWithRubric.success, true);
  assert.equal(
    writeAssignmentSchema.safeParse({ ...validAssignment, rubric: [rubric[0]] }).success,
    false,
  );
  assert.equal(
    writeAssignmentSchema.safeParse({
      ...validAssignment,
      rubric: [rubric[0], { ...rubric[1], id: rubric[0].id }],
    }).success,
    false,
  );

  assert.equal(
    writeAssignmentSchema.safeParse({ ...validAssignment, max_score: 0 }).success,
    false,
  );
  assert.equal(
    writeAssignmentSchema.safeParse({ ...validAssignment, max_score: 10_001 }).success,
    false,
  );
  assert.equal(
    writeAssignmentSchema.safeParse({ ...validAssignment, due_at: "2026-12-20T10:00:00" })
      .success,
    false,
  );
  assert.equal(
    writeAssignmentSchema.safeParse({ ...validAssignment, title: " " }).success,
    false,
  );
  assert.equal(
    writeAssignmentSchema.safeParse({ ...validAssignment, course_id: "bad-id" }).success,
    false,
  );

  const query = assignmentListQuerySchema.safeParse({
    course_id: courseId,
    page: "2",
    per_page: "30",
    status: "published",
  });
  assert.equal(query.success, true);
  assert.equal(assignmentListQuerySchema.safeParse({ status: "archived" }).success, false);
  assert.equal(assignmentListQuerySchema.safeParse({ per_page: "101" }).success, false);
});

test("student submission, grading, and revision schemas enforce content and score bounds", () => {
  const submission = submitAssignmentSchema.safeParse({
    content: "  Jawaban siswa  ",
    attachment_url: " https://drive.google.com/document/d/1 ",
  });
  assert.equal(submission.success, true);
  if (submission.success) assert.equal(submission.data.content, "Jawaban siswa");

  assert.equal(submitAssignmentSchema.safeParse({ content: "   " }).success, false);
  assert.equal(
    submitAssignmentFieldsSchema.safeParse({ content: "", attachment_url: "" }).success,
    true,
  );
  assert.equal(
    submitAssignmentSchema.safeParse({ content: "x".repeat(30_001) }).success,
    false,
  );
  assert.equal(
    submitAssignmentSchema.safeParse({ content: "answer", attachment_url: "x".repeat(1_001) })
      .success,
    false,
  );
  assert.equal(gradeSubmissionSchema.safeParse({ score: 0, feedback: "" }).success, true);
  assert.equal(
    gradeSubmissionSchema.safeParse({
      score: 100,
      rubric_scores: [
        { criterion_id: "analysis", score: 60 },
        { criterion_id: "result", score: 40 },
      ],
    }).success,
    true,
  );
  assert.equal(
    gradeSubmissionSchema.safeParse({
      score: 100,
      rubric_scores: Array.from({ length: 13 }, (_, index) => ({
        criterion_id: String(index),
        score: 1,
      })),
    }).success,
    false,
  );
  assert.equal(gradeSubmissionSchema.safeParse({ score: -1 }).success, false);
  assert.equal(gradeSubmissionSchema.safeParse({ score: "NaN" }).success, false);
  assert.equal(returnSubmissionSchema.safeParse({ feedback: "  " }).success, false);
  assert.equal(
    submissionListQuerySchema.safeParse({ page: "1", per_page: "20" }).success,
    true,
  );
});

test("submission attachment links only allow safe HTTP and HTTPS URLs", () => {
  assert.equal(
    safeSubmissionAttachmentUrl(" https://example.com/homework "),
    "https://example.com/homework",
  );
  assert.equal(safeSubmissionAttachmentUrl(""), "");
  assert.equal(safeSubmissionAttachmentUrl("javascript:alert(1)"), undefined);
  assert.equal(safeSubmissionAttachmentUrl("ftp://example.com/file"), undefined);
  assert.equal(
    safeSubmissionAttachmentUrl("https://student:secret@example.com/file"),
    undefined,
  );
  assert.equal(safeSubmissionAttachmentUrl("relative/path"), undefined);
});
