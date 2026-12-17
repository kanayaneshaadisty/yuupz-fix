import "server-only";

import { ObjectId, type Db } from "mongodb";

import type {
  DashboardData,
  DashboardMetric,
  DashboardTask,
  GradeSummaryRow,
} from "@/features/analytics/types/analytics";
import type { Actor } from "@/server/auth/get-actor";

type CourseDocument = {
  _id: ObjectId;
  name: string;
  status: string;
  academicYearId: ObjectId;
  classGroupId: ObjectId;
  subjectId: ObjectId;
};
type AssignmentDocument = {
  _id: ObjectId;
  courseId: ObjectId;
  title: string;
  status: string;
  dueAt: Date;
  maxScore: number;
};
type SubmissionDocument = {
  _id: ObjectId;
  assignmentId: ObjectId;
  studentId: ObjectId;
  status: string;
  score?: number | null;
  submittedAt?: Date | null;
};

export class AnalyticsDashboardRepository {
  constructor(private readonly database: Db) {}

  async dashboard(actor: Actor, now: Date): Promise<DashboardData> {
    const actorId = new ObjectId(actor.id);
    if (actor.role === "admin") {
      const [teachers, students, activeCourses, gradeSummary] = await Promise.all([
        this.database.collection("user").countDocuments({ role: "teacher", status: "active" }),
        this.database.collection("user").countDocuments({ role: "student", status: "active" }),
        this.database.collection("courses").countDocuments({ status: "active" }),
        this.gradeSummary(),
      ]);
      const metrics: DashboardMetric[] = [
        { key: "active_teachers", label: "Guru aktif", value: teachers },
        { key: "active_students", label: "Siswa aktif", value: students },
        { key: "active_courses", label: "Course aktif", value: activeCourses },
      ];
      return { role: actor.role, metrics, tasks: [], grade_summary: gradeSummary };
    }

    const isTeacher = actor.role === "teacher";
    const membershipCollection = isTeacher ? "courseTeachers" : "courseStudents";
    const memberField = isTeacher ? "teacherId" : "studentId";
    const courseIds = (await this.database
      .collection(membershipCollection)
      .distinct("courseId", { [memberField]: actorId })) as ObjectId[];
    const courses = await this.database
      .collection<CourseDocument>("courses")
      .find({ _id: { $in: courseIds }, status: "active" }, { projection: { _id: 1, name: 1 } })
      .toArray();
    const activeCourseIds = courses.map((course) => course._id);
    const courseNames = new Map(
      courses.map((course) => [course._id.toHexString(), course.name]),
    );
    const assignments = await this.database
      .collection<AssignmentDocument>("assignments")
      .find({ courseId: { $in: activeCourseIds }, status: "published" })
      .toArray();
    const assignmentIds = assignments.map((assignment) => assignment._id);

    if (isTeacher) {
      const pending = assignmentIds.length
        ? await this.database
            .collection<SubmissionDocument>("assignmentSubmissions")
            .aggregate<{ _id: ObjectId; count: number; submittedAt: Date }>([
              { $match: { assignmentId: { $in: assignmentIds }, status: "submitted" } },
              {
                $group: {
                  _id: "$assignmentId",
                  count: { $sum: 1 },
                  submittedAt: { $max: "$submittedAt" },
                },
              },
            ])
            .toArray()
        : [];
      const pendingByAssignment = new Map(pending.map((row) => [row._id.toHexString(), row]));
      const tasks: DashboardTask[] = assignments
        .flatMap((assignment) => {
          const row = pendingByAssignment.get(assignment._id.toHexString());
          return row
            ? [
                {
                  id: assignment._id.toHexString(),
                  kind: "grading" as const,
                  title: assignment.title,
                  context: courseNames.get(assignment.courseId.toHexString()) ?? "Course",
                  status: "needs_grading" as const,
                  count: row.count,
                  attention_at: row.submittedAt?.toISOString() ?? null,
                },
              ]
            : [];
        })
        .sort((a, b) => (b.attention_at ?? "").localeCompare(a.attention_at ?? ""))
        .slice(0, 6);
      const [publishedMaterials, pendingCount] = await Promise.all([
        this.database.collection("courseMaterials").countDocuments({
          courseId: { $in: activeCourseIds },
          status: "published",
        }),
        pending.reduce((total, row) => total + row.count, 0),
      ]);
      return {
        role: actor.role,
        metrics: [
          { key: "courses", label: "Course saya", value: activeCourseIds.length },
          {
            key: "published_materials",
            label: "Materi dipublikasikan",
            value: publishedMaterials,
          },
          { key: "published_assignments", label: "Tugas aktif", value: assignments.length },
          { key: "awaiting_grading", label: "Kiriman perlu dinilai", value: pendingCount },
        ],
        tasks,
      };
    }

    const submissions = assignmentIds.length
      ? await this.database
          .collection<SubmissionDocument>("assignmentSubmissions")
          .find({ studentId: actorId, assignmentId: { $in: assignmentIds } })
          .toArray()
      : [];
    const byAssignment = new Map(
      submissions.map((submission) => [submission.assignmentId.toHexString(), submission]),
    );
    const pendingAssignments = assignments.filter(
      (assignment) => !byAssignment.has(assignment._id.toHexString()),
    );
    const tasks: DashboardTask[] = pendingAssignments
      .map((assignment) => ({
        id: assignment._id.toHexString(),
        kind: "assignment" as const,
        title: assignment.title,
        context: courseNames.get(assignment.courseId.toHexString()) ?? "Course",
        status: assignment.dueAt <= now ? ("overdue" as const) : ("pending" as const),
        count: 0,
        attention_at: assignment.dueAt.toISOString(),
      }))
      .sort((a, b) => (a.attention_at ?? "").localeCompare(b.attention_at ?? ""))
      .slice(0, 6);
    const completedMaterials = await this.database
      .collection("materialProgress")
      .countDocuments({ studentId: actorId });
    const gradedAssignments = submissions.filter(
      (submission) => submission.status === "graded" || submission.status === "returned",
    ).length;
    return {
      role: actor.role,
      metrics: [
        { key: "courses", label: "Course saya", value: activeCourseIds.length },
        {
          key: "assignments_to_submit",
          label: "Tugas perlu dikumpulkan",
          value: pendingAssignments.length,
        },
        { key: "graded_assignments", label: "Tugas sudah dinilai", value: gradedAssignments },
        { key: "completed_materials", label: "Materi selesai", value: completedMaterials },
      ],
      tasks,
    };
  }

  async gradeSummary(): Promise<GradeSummaryRow[]> {
    const courses = await this.database
      .collection<CourseDocument>("courses")
      .find({ status: "active" })
      .sort({ name: 1 })
      .toArray();
    const courseIds = courses.map((course) => course._id);
    const [classes, subjects, years, assignments] = await Promise.all([
      this.database
        .collection<{ _id: ObjectId; name: string }>("classGroups")
        .find({ _id: { $in: courses.map((course) => course.classGroupId) } })
        .toArray(),
      this.database
        .collection<{ _id: ObjectId; name: string }>("subjects")
        .find({ _id: { $in: courses.map((course) => course.subjectId) } })
        .toArray(),
      this.database
        .collection<{ _id: ObjectId; name: string }>("academicYears")
        .find({ _id: { $in: courses.map((course) => course.academicYearId) } })
        .toArray(),
      this.database
        .collection<AssignmentDocument>("assignments")
        .find(
          { courseId: { $in: courseIds }, status: { $in: ["published", "closed"] } },
          { projection: { _id: 1, courseId: 1, maxScore: 1 } },
        )
        .toArray(),
    ]);
    const assignmentsById = new Map(
      assignments.map((assignment) => [
        assignment._id.toHexString(),
        { courseId: assignment.courseId, maxScore: assignment.maxScore },
      ]),
    );
    const submissions = assignments.length
      ? await this.database
          .collection<SubmissionDocument>("assignmentSubmissions")
          .find(
            {
              assignmentId: { $in: assignments.map((assignment) => assignment._id) },
              status: { $in: ["graded", "returned"] },
            },
            { projection: { assignmentId: 1, score: 1 } },
          )
          .toArray()
      : [];
    const totals = new Map<string, { sum: number; count: number }>();
    for (const submission of submissions) {
      if (typeof submission.score !== "number") continue;
      const assignment = assignmentsById.get(submission.assignmentId.toHexString());
      if (!assignment || assignment.maxScore <= 0) continue;
      const key = assignment.courseId.toHexString();
      const total = totals.get(key) ?? { sum: 0, count: 0 };
      total.sum += (submission.score / assignment.maxScore) * 100;
      total.count += 1;
      totals.set(key, total);
    }
    const classNames = new Map(classes.map((item) => [item._id.toHexString(), item.name]));
    const subjectNames = new Map(subjects.map((item) => [item._id.toHexString(), item.name]));
    const yearNames = new Map(years.map((item) => [item._id.toHexString(), item.name]));
    return courses.map((course) => {
      const total = totals.get(course._id.toHexString());
      return {
        course_id: course._id.toHexString(),
        course_name: course.name,
        academic_year_name: yearNames.get(course.academicYearId.toHexString()) ?? "",
        class_name: classNames.get(course.classGroupId.toHexString()) ?? "",
        subject_name: subjectNames.get(course.subjectId.toHexString()) ?? "",
        graded_count: total?.count ?? 0,
        average_percentage: total?.count
          ? Math.round((total.sum / total.count) * 10) / 10
          : null,
      };
    });
  }
}
