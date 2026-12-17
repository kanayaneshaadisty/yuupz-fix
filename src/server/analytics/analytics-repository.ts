import "server-only";

import type { Db, ObjectId } from "mongodb";

import type { Actor } from "@/server/auth/get-actor";
import { getMongoDatabase } from "@/server/database/mongo";
import { AnalyticsDashboardRepository } from "@/server/analytics/analytics-dashboard-repository";
import { AnalyticsInsightsRepository } from "@/server/analytics/analytics-insights-repository";
import { AnalyticsGradeReportRepository } from "@/server/analytics/analytics-grade-report-repository";
import {
  AnalyticsAccessDeniedError,
  AnalyticsNotFoundError,
} from "@/server/analytics/analytics-repository-errors";

export { AnalyticsAccessDeniedError, AnalyticsNotFoundError };

export class AnalyticsRepository {
  private readonly dashboardData: AnalyticsDashboardRepository;
  private readonly learningData: AnalyticsInsightsRepository;
  private readonly gradeReportData: AnalyticsGradeReportRepository;

  constructor(database: Db) {
    this.dashboardData = new AnalyticsDashboardRepository(database);
    this.learningData = new AnalyticsInsightsRepository(database);
    this.gradeReportData = new AnalyticsGradeReportRepository(database, this.dashboardData);
  }

  static async connect(): Promise<AnalyticsRepository> {
    return new AnalyticsRepository(await getMongoDatabase());
  }

  dashboard(actor: Actor, now: Date) {
    return this.dashboardData.dashboard(actor, now);
  }

  courseLearning(actor: Actor, courseId: ObjectId) {
    return this.learningData.courseLearning(actor, courseId);
  }

  gradeReport(actor: Actor, courseId?: ObjectId) {
    return this.gradeReportData.report(actor, courseId);
  }
}
