import "server-only";

import { ObjectId } from "mongodb";

import type { Actor } from "@/server/auth/get-actor";
import {
  canAccessAnalytics,
  canAccessCourseLearning,
  canAccessGradeReport,
} from "@/features/analytics/lib/analytics-access";
import {
  AnalyticsAccessDeniedError,
  AnalyticsNotFoundError,
  AnalyticsRepository,
} from "@/server/analytics/analytics-repository";
import { AnalyticsServiceError } from "@/server/analytics/analytics-errors";

export class AnalyticsService {
  constructor(private readonly repository: AnalyticsRepository) {}

  static async connect(): Promise<AnalyticsService> {
    return new AnalyticsService(await AnalyticsRepository.connect());
  }

  async dashboard(actor: Actor) {
    this.requireRole(actor);
    return this.repository.dashboard(actor, new Date());
  }

  async courseLearning(actor: Actor, courseIdValue: string) {
    if (!canAccessCourseLearning(actor.role)) {
      throw new AnalyticsServiceError(
        403,
        "ANALYTICS_ACCESS_DENIED",
        "Ringkasan belajar course hanya tersedia untuk guru yang ditugaskan.",
      );
    }
    if (!/^[a-f\\d]{24}$/i.test(courseIdValue) || !ObjectId.isValid(courseIdValue)) {
      throw new AnalyticsServiceError(400, "COURSE_ID_INVALID", "ID course tidak valid.");
    }
    try {
      return await this.repository.courseLearning(actor, new ObjectId(courseIdValue));
    } catch (error) {
      if (error instanceof AnalyticsNotFoundError) {
        throw new AnalyticsServiceError(404, "COURSE_NOT_FOUND", "Course tidak ditemukan.");
      }
      if (error instanceof AnalyticsAccessDeniedError) {
        throw new AnalyticsServiceError(
          403,
          "COURSE_ACCESS_DENIED",
          "Course tidak tersedia untuk akun ini.",
        );
      }
      throw error;
    }
  }

  async gradeReport(actor: Actor, courseIdValue?: string) {
    if (!canAccessGradeReport(actor.role)) {
      throw new AnalyticsServiceError(
        403,
        "ANALYTICS_ACCESS_DENIED",
        "Rekap nilai tidak tersedia untuk role ini.",
      );
    }
    if (actor.role === "headmaster" && courseIdValue !== undefined) {
      throw new AnalyticsServiceError(
        400,
        "GRADE_REPORT_FILTER_INVALID",
        "Ringkasan Kepala Sekolah hanya menampilkan data agregat.",
      );
    }
    if (
      courseIdValue !== undefined &&
      (!/^[a-f\d]{24}$/i.test(courseIdValue) || !ObjectId.isValid(courseIdValue))
    ) {
      throw new AnalyticsServiceError(400, "COURSE_ID_INVALID", "ID course tidak valid.");
    }
    try {
      return await this.repository.gradeReport(
        actor,
        courseIdValue ? new ObjectId(courseIdValue) : undefined,
      );
    } catch (error) {
      if (error instanceof AnalyticsNotFoundError) {
        throw new AnalyticsServiceError(404, "COURSE_NOT_FOUND", "Course tidak ditemukan.");
      }
      if (error instanceof AnalyticsAccessDeniedError) {
        throw new AnalyticsServiceError(
          403,
          "COURSE_ACCESS_DENIED",
          "Course tidak tersedia untuk akun ini.",
        );
      }
      throw error;
    }
  }

  private requireRole(actor: Actor): void {
    if (!canAccessAnalytics(actor.role)) {
      throw new AnalyticsServiceError(
        403,
        "ANALYTICS_ACCESS_DENIED",
        "Ringkasan tidak tersedia untuk akun ini.",
      );
    }
  }
}
