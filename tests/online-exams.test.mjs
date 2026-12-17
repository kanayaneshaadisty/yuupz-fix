import assert from "node:assert/strict";
import test from "node:test";

import { onlineExamDeadline } from "../src/features/exams/lib/exam-deadline.ts";
import { examWriteSchema } from "../src/features/exams/schemas/exam-schemas.ts";

const courseId = "000000000000000000000102";
const validExam = {
  course_id: courseId,
  title: "Ujian sintetis",
  instructions: "Pilih satu jawaban.",
  open_at: "2026-12-06T08:00:00Z",
  close_at: "2026-12-06T09:00:00Z",
  duration_minutes: 45,
  questions: [
    {
      prompt: "Berapa hasil 2 + 2?",
      explanation: "Empat.",
      points: 10,
      options: [
        { content: "3", is_correct: false },
        { content: "4", is_correct: true },
      ],
    },
  ],
};

test("online exam schema accepts a scheduled single-choice assessment and rejects invalid windows", () => {
  assert.equal(examWriteSchema.safeParse(validExam).success, true);
  assert.equal(
    examWriteSchema.safeParse({ ...validExam, close_at: validExam.open_at }).success,
    false,
  );
  assert.equal(examWriteSchema.safeParse({ ...validExam, duration_minutes: 0 }).success, false);
  assert.equal(
    examWriteSchema.safeParse({
      ...validExam,
      questions: [
        {
          ...validExam.questions[0],
          options: validExam.questions[0].options.map((option) => ({
            ...option,
            is_correct: false,
          })),
        },
      ],
    }).success,
    false,
  );
});

test("online exam deadline is the earlier of duration and scheduled close", () => {
  const startedAt = new Date("2026-12-06T08:00:00.000Z");
  assert.equal(
    onlineExamDeadline(startedAt, new Date("2026-12-06T09:00:00.000Z"), 30).toISOString(),
    "2026-12-06T08:30:00.000Z",
  );
  assert.equal(
    onlineExamDeadline(startedAt, new Date("2026-12-06T08:10:00.000Z"), 30).toISOString(),
    "2026-12-06T08:10:00.000Z",
  );
});
