import type { RubricCriterion, RubricScore } from "@/features/assignments/types/assignment";
import { AssignmentServiceError } from "@/server/assignments/assignment-errors";

export function encodeRubric(criteria: RubricCriterion[], maxScore: number): string | null {
  if (!criteria.length) return null;
  if (criteria.length > 12) {
    throw rubricError("ASSIGNMENT_RUBRIC_INVALID", "Rubrik maksimal memiliki 12 kriteria.");
  }
  const seen = new Set<string>();
  const normalized = criteria.map((criterion) => ({
    id: criterion.id.trim(),
    title: criterion.title.trim(),
    description: criterion.description.trim(),
    max_score: criterion.max_score,
  }));
  let total = 0;
  for (const criterion of normalized) {
    if (
      !criterion.id ||
      criterion.id.length > 60 ||
      !criterion.title ||
      criterion.title.length > 100 ||
      criterion.description.length > 500 ||
      !Number.isFinite(criterion.max_score) ||
      criterion.max_score <= 0 ||
      criterion.max_score > 10_000 ||
      seen.has(criterion.id)
    ) {
      throw rubricError(
        "ASSIGNMENT_RUBRIC_INVALID",
        "Setiap kriteria rubrik memerlukan nama dan poin maksimal yang valid.",
      );
    }
    seen.add(criterion.id);
    total += criterion.max_score;
  }
  if (Math.abs(total - maxScore) > 0.01) {
    throw rubricError(
      "ASSIGNMENT_RUBRIC_TOTAL_INVALID",
      "Jumlah poin rubrik harus sama dengan skor maksimal tugas.",
    );
  }
  return JSON.stringify(normalized);
}

export function decodeRubric(raw: string | null | undefined): RubricCriterion[] {
  if (!raw?.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRubricCriterion);
  } catch {
    return [];
  }
}

export function decodeRubricScores(raw: string | null | undefined): RubricScore[] {
  if (!raw?.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRubricScore);
  } catch {
    return [];
  }
}

export function encodeRubricScores(
  rubricJson: string | null | undefined,
  scores: RubricScore[] | undefined,
  totalScore: number,
): string | null {
  const criteria = decodeRubric(rubricJson);
  const submitted = scores ?? [];
  if (!criteria.length) {
    if (submitted.length) {
      throw rubricError(
        "ASSIGNMENT_RUBRIC_SCORE_INVALID",
        "Tugas ini tidak menggunakan rubrik.",
      );
    }
    return null;
  }
  if (submitted.length !== criteria.length) {
    throw rubricError(
      "ASSIGNMENT_RUBRIC_SCORE_REQUIRED",
      "Nilai untuk setiap kriteria rubrik harus diisi.",
    );
  }

  const criteriaById = new Map(criteria.map((criterion) => [criterion.id, criterion]));
  const seen = new Set<string>();
  let sum = 0;
  const normalized = submitted.map((score) => ({
    criterion_id: score.criterion_id.trim(),
    score: score.score,
    feedback: score.feedback.trim(),
  }));
  for (const score of normalized) {
    const criterion = criteriaById.get(score.criterion_id);
    if (
      !criterion ||
      seen.has(score.criterion_id) ||
      !Number.isFinite(score.score) ||
      score.score < 0 ||
      score.score > criterion.max_score ||
      score.feedback.length > 1_000
    ) {
      throw rubricError(
        "ASSIGNMENT_RUBRIC_SCORE_INVALID",
        "Nilai kriteria harus berada dalam rentang poin rubrik.",
      );
    }
    seen.add(score.criterion_id);
    sum += score.score;
  }
  if (Math.abs(sum - totalScore) > 0.01) {
    throw rubricError(
      "ASSIGNMENT_RUBRIC_TOTAL_INVALID",
      "Nilai akhir harus sama dengan jumlah nilai setiap kriteria.",
    );
  }
  return JSON.stringify(normalized);
}

function isRubricCriterion(value: unknown): value is RubricCriterion {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<RubricCriterion>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.description === "string" &&
    typeof candidate.max_score === "number" &&
    Number.isFinite(candidate.max_score) &&
    candidate.max_score > 0
  );
}

function isRubricScore(value: unknown): value is RubricScore {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<RubricScore>;
  return (
    typeof candidate.criterion_id === "string" &&
    typeof candidate.score === "number" &&
    Number.isFinite(candidate.score) &&
    typeof candidate.feedback === "string"
  );
}

function rubricError(code: string, message: string): AssignmentServiceError {
  return new AssignmentServiceError(422, code, message);
}
