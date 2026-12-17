import "server-only";

import { ObjectId, type Db } from "mongodb";

import type {
  GradeReportAssessment,
  GradeReportCourse,
  GradeReportCourseOption,
  GradeReportStudent,
  GradeReportTeacher,
  HeadmasterGradeReport,
  TeacherGradeReport,
  CurriculumGradeReport,
} from "@/features/analytics/types/analytics";
import { decodeRubric } from "@/server/assignments/assignment-rubric";
import { gradeReportResult } from "@/features/analytics/lib/grade-report";
import type { Actor } from "@/server/auth/get-actor";
import { AnalyticsDashboardRepository } from "@/server/analytics/analytics-dashboard-repository";
import {
  AnalyticsAccessDeniedError,
  AnalyticsNotFoundError,
} from "@/server/analytics/analytics-repository-errors";

type CourseDocument = {
  _id: ObjectId;
  name: string;
  status: string;
  academicYearId: ObjectId;
  classGroupId: ObjectId;
  subjectId: ObjectId;
};
type NamedDocument = { _id: ObjectId; name: string };
type UserDocument = {
  _id: ObjectId;
  name: string;
  username: string;
  role: string;
  status?: string;
};
type MembershipDocument = { courseId: ObjectId; teacherId?: ObjectId; studentId?: ObjectId };
type AssignmentDocument = {
  _id: ObjectId;
  courseId: ObjectId;
  title: string;
  dueAt: Date;
  maxScore: number;
  rubricJson?: string | null;
  status: "draft" | "published" | "closed";
  createdAt: Date;
};
type SubmissionDocument = {
  _id: ObjectId;
  assignmentId: ObjectId;
  studentId: ObjectId;
  status: string;
  score?: number | null;
};
type OnlineExamDocument = {
  _id: ObjectId;
  courseId: ObjectId;
  title: string;
  kind: "exam";
  status: "draft" | "published";
  resultsPublishedAt?: Date | null;
  createdAt: Date;
};
type OnlineExamAttemptDocument = {
  quizId: ObjectId;
  studentId: ObjectId;
  status: "in_progress" | "submitted";
  score: number | null;
};
type OnlineExamQuestionDocument = { quizId: ObjectId; points: number };

export class AnalyticsGradeReportRepository {
  constructor(
    private readonly database: Db,
    private readonly dashboard: AnalyticsDashboardRepository,
  ) {}

  async report(
    actor: Actor,
    selectedCourseId?: ObjectId,
  ): Promise<TeacherGradeReport | CurriculumGradeReport | HeadmasterGradeReport> {
    if (actor.role === "headmaster") {
      return { role: "headmaster", grade_summary: await this.dashboard.gradeSummary() };
    }

    const teacher = actor.role === "teacher";
    const curriculum = actor.role === "curriculum_coordinator";
    if (!teacher && !curriculum) throw new AnalyticsAccessDeniedError();

    const assignedCourseIds = teacher
      ? await this.database
          .collection<MembershipDocument>("courseTeachers")
          .distinct("courseId", { teacherId: new ObjectId(actor.id) })
      : undefined;
    const assignedIds = (assignedCourseIds ?? []) as ObjectId[];

    if (
      teacher &&
      selectedCourseId &&
      !assignedIds.some((courseId) => courseId.equals(selectedCourseId))
    ) {
      throw new AnalyticsAccessDeniedError();
    }

    const courseFilter = {
      status: "active",
      ...(teacher ? { _id: { $in: assignedIds } } : {}),
    };
    const courses = await this.database
      .collection<CourseDocument>("courses")
      .find(courseFilter)
      .sort({ name: 1 })
      .toArray();

    const selectedCourseDocument = selectedCourseId
      ? courses.find((course) => course._id.equals(selectedCourseId))
      : undefined;
    if (selectedCourseId && !selectedCourseDocument) {
      if (teacher) throw new AnalyticsAccessDeniedError();
      throw new AnalyticsNotFoundError();
    }

    const courseIds = courses.map((course) => course._id);
    const [classes, subjects, years, teacherAssignments] = await Promise.all([
      this.database
        .collection<NamedDocument>("classGroups")
        .find({ _id: { $in: courses.map((course) => course.classGroupId) } })
        .toArray(),
      this.database
        .collection<NamedDocument>("subjects")
        .find({ _id: { $in: courses.map((course) => course.subjectId) } })
        .toArray(),
      this.database
        .collection<NamedDocument>("academicYears")
        .find({ _id: { $in: courses.map((course) => course.academicYearId) } })
        .toArray(),
      courseIds.length
        ? this.database
            .collection<MembershipDocument>("courseTeachers")
            .find(
              { courseId: { $in: courseIds } },
              { projection: { courseId: 1, teacherId: 1 } },
            )
            .toArray()
        : [],
    ]);

    const teacherIds = uniqueObjectIds(
      teacherAssignments.flatMap((membership) =>
        membership.teacherId ? [membership.teacherId] : [],
      ),
    );
    const [courseTeachers, activeTeacherUsers] = await Promise.all([
      teacherIds.length
        ? this.database
            .collection<UserDocument>("user")
            .find(
              { _id: { $in: teacherIds }, role: "teacher" },
              { projection: { _id: 1, name: 1, role: 1 } },
            )
            .toArray()
        : [],
      curriculum
        ? this.database
            .collection<UserDocument>("user")
            .find(
              { role: "teacher", status: "active" },
              { projection: { _id: 1, name: 1, role: 1 } },
            )
            .sort({ name: 1 })
            .toArray()
        : [],
    ]);

    const classNames = new Map(classes.map((item) => [item._id.toHexString(), item.name]));
    const subjectNames = new Map(subjects.map((item) => [item._id.toHexString(), item.name]));
    const yearNames = new Map(years.map((item) => [item._id.toHexString(), item.name]));
    const teacherNames = new Map(
      courseTeachers.map((user) => [user._id.toHexString(), user.name]),
    );
    const teacherIdsByCourse = new Map<string, string[]>();
    for (const membership of teacherAssignments) {
      if (!membership.teacherId) continue;
      const key = membership.courseId.toHexString();
      teacherIdsByCourse.set(key, [
        ...(teacherIdsByCourse.get(key) ?? []),
        membership.teacherId.toHexString(),
      ]);
    }

    const options: GradeReportCourseOption[] = courses.map((course) => ({
      course_id: course._id.toHexString(),
      course_name: course.name,
      academic_year_name: yearNames.get(course.academicYearId.toHexString()) ?? "",
      class_name: classNames.get(course.classGroupId.toHexString()) ?? "",
      subject_name: subjectNames.get(course.subjectId.toHexString()) ?? "",
      teacher_names: (teacherIdsByCourse.get(course._id.toHexString()) ?? [])
        .map((id) => teacherNames.get(id))
        .filter((name): name is string => Boolean(name)),
    }));

    const selectedCourseOption = selectedCourseId
      ? options.find((course) => course.course_id === selectedCourseId.toHexString())
      : undefined;
    const selectedCourse =
      selectedCourseDocument && selectedCourseOption
        ? await this.courseReport(selectedCourseDocument, selectedCourseOption, teacher)
        : null;

    if (teacher) return { role: "teacher", courses: options, selected_course: selectedCourse };

    const teacherCourseCounts = new Map<string, number>();
    for (const membership of teacherAssignments) {
      if (!membership.teacherId) continue;
      const key = membership.teacherId.toHexString();
      teacherCourseCounts.set(key, (teacherCourseCounts.get(key) ?? 0) + 1);
    }
    const teachers: GradeReportTeacher[] = activeTeacherUsers.map((user) => ({
      full_name: user.name,
      active_course_count: teacherCourseCounts.get(user._id.toHexString()) ?? 0,
    }));
    return {
      role: "curriculum_coordinator",
      teachers,
      courses: options,
      selected_course: selectedCourse,
    };
  }

  private async courseReport(
    course: CourseDocument,
    option: GradeReportCourseOption,
    includeReviewContext: boolean,
  ): Promise<GradeReportCourse> {
    const [enrollments, assignments, exams] = await Promise.all([
      this.database
        .collection<MembershipDocument>("courseStudents")
        .find({ courseId: course._id }, { projection: { studentId: 1 } })
        .toArray(),
      this.database
        .collection<AssignmentDocument>("assignments")
        .find({ courseId: course._id, status: { $in: ["published", "closed"] } })
        .project({
          _id: 1,
          title: 1,
          dueAt: 1,
          maxScore: 1,
          rubricJson: 1,
          status: 1,
          createdAt: 1,
        })
        .sort({ createdAt: 1, _id: 1 })
        .toArray(),
      this.database
        .collection<OnlineExamDocument>("practiceQuizzes")
        .find({
          courseId: course._id,
          kind: "exam",
          status: "published",
          resultsPublishedAt: { $type: "date" },
        })
        .project({ _id: 1, title: 1, createdAt: 1 })
        .sort({ createdAt: 1, _id: 1 })
        .toArray(),
    ]);

    const studentIds = uniqueObjectIds(
      enrollments.flatMap((enrollment) => (enrollment.studentId ? [enrollment.studentId] : [])),
    );
    const assignmentIds = assignments.map((assignment) => assignment._id);
    const examIds = exams.map((exam) => exam._id);
    const [students, submissions, examAttempts, examQuestions] = await Promise.all([
      studentIds.length
        ? this.database
            .collection<UserDocument>("user")
            .find(
              { _id: { $in: studentIds }, role: "student" },
              { projection: { _id: 1, name: 1, username: 1, role: 1 } },
            )
            .sort({ name: 1 })
            .toArray()
        : [],
      assignmentIds.length && studentIds.length
        ? this.database
            .collection<SubmissionDocument>("assignmentSubmissions")
            .find(
              { assignmentId: { $in: assignmentIds }, studentId: { $in: studentIds } },
              { projection: { assignmentId: 1, studentId: 1, status: 1, score: 1 } },
            )
            .toArray()
        : [],
      examIds.length && studentIds.length
        ? this.database
            .collection<OnlineExamAttemptDocument>("practiceQuizAttempts")
            .find(
              { quizId: { $in: examIds }, studentId: { $in: studentIds } },
              { projection: { quizId: 1, studentId: 1, status: 1, score: 1 } },
            )
            .toArray()
        : [],
      examIds.length
        ? this.database
            .collection<OnlineExamQuestionDocument>("practiceQuizQuestions")
            .find({ quizId: { $in: examIds } }, { projection: { quizId: 1, points: 1 } })
            .toArray()
        : [],
    ]);

    const submissionsByPair = new Map(
      submissions.map((submission) => [
        `${submission.assignmentId.toHexString()}:${submission.studentId.toHexString()}`,
        submission,
      ]),
    );
    const examAttemptsByPair = new Map(
      examAttempts.map((attempt) => [
        `${attempt.quizId.toHexString()}:${attempt.studentId.toHexString()}`,
        attempt,
      ]),
    );
    const examMaxScores = new Map<string, number>();
    for (const question of examQuestions) {
      const examId = question.quizId.toHexString();
      examMaxScores.set(examId, (examMaxScores.get(examId) ?? 0) + question.points);
    }
    const assessments: GradeReportAssessment[] = [
      ...assignments.map((assignment) => ({
        id: assignment._id.toHexString(),
        source_type: "assignment" as const,
        title: assignment.title,
        max_score: assignment.maxScore,
        ...(includeReviewContext
          ? {
              review_context: {
                due_at: assignment.dueAt.toISOString(),
                status: assignment.status as "published" | "closed",
                rubric: decodeRubric(assignment.rubricJson),
              },
            }
          : {}),
      })),
      ...exams.map((exam) => ({
        id: exam._id.toHexString(),
        source_type: "online_exam" as const,
        title: exam.title,
        max_score: examMaxScores.get(exam._id.toHexString()) ?? 0,
      })),
    ];
    const reportStudents: GradeReportStudent[] = students.map((student) => ({
      id: student._id.toHexString(),
      full_name: student.name,
      identifier: student.username,
      results: [
        ...assignments.map((assignment) => {
          const assessmentId = assignment._id.toHexString();
          const submission = submissionsByPair.get(
            `${assessmentId}:${student._id.toHexString()}`,
          );
          return gradeReportResult(
            assessmentId,
            submission ? { ...submission, id: submission._id.toHexString() } : undefined,
            includeReviewContext,
          );
        }),
        ...exams.map((exam) => {
          const assessmentId = exam._id.toHexString();
          const attempt = examAttemptsByPair.get(
            `${assessmentId}:${student._id.toHexString()}`,
          );
          if (!attempt) {
            return {
              assessment_id: assessmentId,
              status: "not_submitted" as const,
              score: null,
            };
          }
          return attempt.status === "submitted"
            ? {
                assessment_id: assessmentId,
                status: "graded" as const,
                score: attempt.score,
              }
            : { assessment_id: assessmentId, status: "expired" as const, score: null };
        }),
      ],
    }));

    return { ...option, assessments, students: reportStudents };
  }
}

function uniqueObjectIds(values: ObjectId[]): ObjectId[] {
  return [...new Map(values.map((value) => [value.toHexString(), value])).values()];
}
