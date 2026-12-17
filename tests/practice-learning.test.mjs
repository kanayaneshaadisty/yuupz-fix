import assert from "node:assert/strict";
import test from "node:test";

import {
  announcementListQuerySchema,
  announcementWriteSchema,
  learningCalendarQuerySchema,
} from "../src/features/learning/schemas/learning-schemas.ts";
import {
  practiceSubmitSchema,
  practiceWriteSchema,
} from "../src/features/practice/schemas/practice-schemas.ts";

const courseId = "000000000000000000000102";
const validQuiz = {
  course_id: courseId,
  title: "Kuis latihan",
  position: 1,
  max_attempts: 3,
  questions: [
    {
      prompt: "Berapa hasil 4 × 5?",
      explanation: "Empat dikali lima sama dengan dua puluh.",
      points: 2,
      options: [
        { content: "20", is_correct: true },
        { content: "25", is_correct: false },
      ],
    },
  ],
};

test("practice quiz schema enforces one correct choice, score bounds, and option counts", () => {
  const parsed = practiceWriteSchema.safeParse(validQuiz);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(
      parsed.data.questions[0].explanation,
      "Empat dikali lima sama dengan dua puluh.",
    );
    assert.equal(parsed.data.material_id, null);
  }

  assert.equal(
    practiceWriteSchema.safeParse({
      ...validQuiz,
      questions: [
        {
          ...validQuiz.questions[0],
          options: [
            { content: "20", is_correct: false },
            { content: "25", is_correct: false },
          ],
        },
      ],
    }).success,
    false,
  );
  assert.equal(practiceWriteSchema.safeParse({ ...validQuiz, max_attempts: 0 }).success, false);
  assert.equal(
    practiceWriteSchema.safeParse({
      ...validQuiz,
      questions: [
        { ...validQuiz.questions[0], options: [{ content: "Satu", is_correct: true }] },
      ],
    }).success,
    false,
  );
});

test("practice attempt accepts blank answers but rejects duplicate question answers", () => {
  const questionId = "000000000000000000000202";
  assert.equal(
    practiceSubmitSchema.safeParse({
      answers: [{ question_id: questionId, selected_option_id: "" }],
    }).success,
    true,
  );
  assert.equal(
    practiceSubmitSchema.safeParse({
      answers: [
        { question_id: questionId, selected_option_id: "" },
        { question_id: questionId, selected_option_id: "" },
      ],
    }).success,
    false,
  );
});

test("announcement inputs and learning calendar ranges are bounded", () => {
  assert.equal(
    announcementWriteSchema.safeParse({
      course_id: courseId,
      title: "Info kelas",
      body: "Materi pekan ini sudah tersedia.",
      priority: "normal",
      scheduled_at: "2026-12-03T09:00:00.000+07:00",
    }).success,
    true,
  );
  assert.equal(
    announcementWriteSchema.safeParse({
      course_id: courseId,
      title: " ",
      body: "Isi",
      priority: "normal",
    }).success,
    false,
  );
  assert.equal(
    announcementListQuerySchema.safeParse({ page: "1", per_page: "20" }).success,
    true,
  );
  assert.equal(
    learningCalendarQuerySchema.safeParse({ from: "2026-12-01", to: "2027-02-28" }).success,
    true,
  );
  assert.equal(
    learningCalendarQuerySchema.safeParse({ from: "2026-12-01", to: "2027-03-01" }).success,
    false,
  );
});
