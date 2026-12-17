import "server-only";

import { ObjectId, type Db } from "mongodb";

import type { CourseLearningSummary } from "@/features/analytics/types/analytics";
import type { Actor } from "@/server/auth/get-actor";
import type { CourseDocument } from "@/server/analytics/analytics-repository-types";
import {
  AnalyticsAccessDeniedError,
  AnalyticsNotFoundError,
} from "@/server/analytics/analytics-repository-errors";

export class AnalyticsInsightsRepository {
  constructor(private readonly database: Db) {}
  async courseLearning(actor: Actor, courseId: ObjectId): Promise<CourseLearningSummary> {
    const course = await this.database
      .collection<CourseDocument>("courses")
      .findOne({ _id: courseId }, { projection: { _id: 1, name: 1 } });
    if (!course) throw new AnalyticsNotFoundError();

    const actorId = new ObjectId(actor.id);
    const managesCourse = await this.database
      .collection("courseTeachers")
      .findOne({ courseId, teacherId: actorId }, { projection: { _id: 1 } });
    if (!managesCourse) throw new AnalyticsAccessDeniedError();

    const enrollments = await this.database
      .collection<{ courseId: ObjectId; studentId: ObjectId }>("courseStudents")
      .find({ courseId }, { projection: { studentId: 1 } })
      .toArray();
    const studentIds = [
      ...new Map(
        enrollments.map(({ studentId }) => [studentId.toHexString(), studentId]),
      ).values(),
    ];
    const [materials, assignments, quizzes] = await Promise.all([
      this.database
        .collection("courseMaterials")
        .find({ courseId, status: "published" }, { projection: { _id: 1 } })
        .toArray(),
      this.database
        .collection("assignments")
        .find({ courseId, status: "published" }, { projection: { _id: 1 } })
        .toArray(),
      this.database
        .collection("practiceQuizzes")
        .find({ courseId, status: "published" }, { projection: { _id: 1 } })
        .toArray(),
    ]);
    const materialIds = materials.map(({ _id }) => _id);
    const assignmentIds = assignments.map(({ _id }) => _id);
    const quizIds = quizzes.map(({ _id }) => _id);
    const [materialCompletions, assignmentSubmissions, gradedSubmissions, attempts] =
      studentIds.length
        ? await Promise.all([
            materialIds.length
              ? this.database.collection("materialProgress").countDocuments({
                  materialId: { $in: materialIds },
                  studentId: { $in: studentIds },
                })
              : 0,
            assignmentIds.length
              ? this.database.collection("assignmentSubmissions").countDocuments({
                  assignmentId: { $in: assignmentIds },
                  studentId: { $in: studentIds },
                  status: { $in: ["submitted", "graded"] },
                })
              : 0,
            assignmentIds.length
              ? this.database.collection("assignmentSubmissions").countDocuments({
                  assignmentId: { $in: assignmentIds },
                  studentId: { $in: studentIds },
                  status: "graded",
                })
              : 0,
            quizIds.length
              ? this.database
                  .collection<{ score: number | null; maxScore: number }>(
                    "practiceQuizAttempts",
                  )
                  .find(
                    {
                      quizId: { $in: quizIds },
                      studentId: { $in: studentIds },
                      status: "submitted",
                    },
                    { projection: { score: 1, maxScore: 1 } },
                  )
                  .toArray()
              : [],
          ])
        : [0, 0, 0, []];
    const scoredAttempts = attempts.flatMap((attempt) =>
      typeof attempt.score === "number" && attempt.maxScore > 0
        ? [{ score: attempt.score, maxScore: attempt.maxScore }]
        : [],
    );
    const quizAverage = scoredAttempts.length
      ? scoredAttempts.reduce(
          (total, attempt) => total + (attempt.score / attempt.maxScore) * 100,
          0,
        ) / scoredAttempts.length
      : 0;

    return {
      course_id: courseId.toHexString(),
      course_name: course.name,
      enrolled_students: studentIds.length,
      published_materials: materials.length,
      material_completions: materialCompletions,
      material_completion_rate: percent(
        materialCompletions,
        studentIds.length * materials.length,
      ),
      published_assignments: assignments.length,
      assignment_submissions: assignmentSubmissions,
      graded_submissions: gradedSubmissions,
      assignment_submission_rate: percent(
        assignmentSubmissions,
        studentIds.length * assignments.length,
      ),
      published_quizzes: quizzes.length,
      quiz_attempts: attempts.length,
      quiz_average_percent: roundPercent(quizAverage),
    };
  }
}

function percent(value: number, denominator: number): number {
  return denominator ? roundPercent((value / denominator) * 100) : 0;
}

function roundPercent(value: number): number {
  return Math.round(value * 10) / 10;
}
