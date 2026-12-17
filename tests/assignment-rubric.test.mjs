import assert from "node:assert/strict";
import { test } from "node:test";

import {
  decodeRubric,
  decodeRubricScores,
  encodeRubric,
  encodeRubricScores,
} from "../src/server/assignments/assignment-rubric.ts";

const rubric = [
  { id: "analysis", title: "Analisis", description: "Jelaskan alasan", max_score: 60 },
  { id: "result", title: "Hasil", description: "Jawaban tepat", max_score: 40 },
];
const scores = [
  { criterion_id: "analysis", score: 54, feedback: "Alasan cukup lengkap." },
  { criterion_id: "result", score: 38, feedback: "Hasil benar." },
];

test("assignment rubric values normalize and survive storage decoding", () => {
  const encoded = encodeRubric(
    [{ ...rubric[0], title: "  Analisis  ", description: "  Jelaskan alasan  " }, rubric[1]],
    100,
  );
  assert.ok(encoded);
  assert.deepEqual(decodeRubric(encoded), [
    { ...rubric[0], title: "Analisis", description: "Jelaskan alasan" },
    rubric[1],
  ]);
  assert.equal(encodeRubric([], 100), null);
  assert.deepEqual(decodeRubric("not-json"), []);
});

test("assignment rubric definitions enforce unique criteria and matching totals", () => {
  assert.throws(() => encodeRubric([rubric[0]], 100), {
    code: "ASSIGNMENT_RUBRIC_TOTAL_INVALID",
    status: 422,
  });
  assert.throws(() => encodeRubric([rubric[0], { ...rubric[1], id: "analysis" }], 100), {
    code: "ASSIGNMENT_RUBRIC_INVALID",
    status: 422,
  });
  assert.throws(
    () => encodeRubric([{ ...rubric[0], max_score: Number.POSITIVE_INFINITY }, rubric[1]], 100),
    { code: "ASSIGNMENT_RUBRIC_INVALID", status: 422 },
  );
});

test("rubric grading requires every criterion and a score equal to the final grade", () => {
  const encodedRubric = encodeRubric(rubric, 100);
  assert.ok(encodedRubric);
  const encodedScores = encodeRubricScores(encodedRubric, scores, 92);
  assert.ok(encodedScores);
  assert.deepEqual(decodeRubricScores(encodedScores), scores);
  assert.equal(encodeRubricScores(null, undefined, 92), null);
  assert.throws(() => encodeRubricScores(encodedRubric, [scores[0]], 54), {
    code: "ASSIGNMENT_RUBRIC_SCORE_REQUIRED",
  });
  assert.throws(() => encodeRubricScores(encodedRubric, scores, 100), {
    code: "ASSIGNMENT_RUBRIC_TOTAL_INVALID",
  });
});

test("rubric grading rejects duplicate, unknown, and out-of-range criterion scores", () => {
  const encodedRubric = encodeRubric(rubric, 100);
  assert.ok(encodedRubric);
  assert.throws(
    () =>
      encodeRubricScores(
        encodedRubric,
        [scores[0], { ...scores[1], criterion_id: "analysis" }],
        92,
      ),
    { code: "ASSIGNMENT_RUBRIC_SCORE_INVALID" },
  );
  assert.throws(
    () =>
      encodeRubricScores(
        encodedRubric,
        [scores[0], { ...scores[1], criterion_id: "unlisted" }],
        92,
      ),
    { code: "ASSIGNMENT_RUBRIC_SCORE_INVALID" },
  );
  assert.throws(
    () => encodeRubricScores(encodedRubric, [scores[0], { ...scores[1], score: 41 }], 95),
    { code: "ASSIGNMENT_RUBRIC_SCORE_INVALID" },
  );
  assert.throws(
    () =>
      encodeRubricScores(
        encodedRubric,
        [scores[0], { ...scores[1], feedback: "x".repeat(1_001) }],
        92,
      ),
    { code: "ASSIGNMENT_RUBRIC_SCORE_INVALID" },
  );
});
