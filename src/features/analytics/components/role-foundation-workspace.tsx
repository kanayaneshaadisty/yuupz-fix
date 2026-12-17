"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  ChartNoAxesCombined,
  ClipboardList,
  Inbox,
  PencilLine,
  RefreshCw,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SelectField } from "@/components/ui/select-field";
import { WorkbookDownloadButton } from "@/components/workspace/workbook-download-button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { useGradeReport } from "@/features/analytics/hooks/use-analytics";
import * as analyticsService from "@/features/analytics/services/analytics-service";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import { AssignmentEditorDialog } from "@/features/assignments/components/assignment-editor-dialog";
import { AssignmentReviewPanel } from "@/features/assignments/components/assignment-review-panel";
import { useAssignments } from "@/features/assignments/hooks/use-assignments";
import type {
  AssignmentRecord,
  AssignmentReviewContext,
} from "@/features/assignments/types/assignment";
import type {
  GradeReportCourse,
  GradeReportCourseOption,
  GradeReportData,
  GradeReportResult,
  GradeReportTeacher,
  GradeSummaryRow,
} from "@/features/analytics/types/analytics";
import { ROLE_LABELS, type Role } from "@/domain/identity/roles";
import styles from "./dashboard-role.module.css";

type ReportRole = Extract<Role, "teacher" | "headmaster" | "curriculum_coordinator">;
type LeadershipRole = Extract<Role, "headmaster" | "curriculum_coordinator">;

export function RoleFoundationWorkspace({
  name,
  role,
}: {
  name: string;
  role: LeadershipRole;
}) {
  return <GradeReportWorkspace name={name} role={role} />;
}

export function TeacherGradebookWorkspace({ name }: { name: string }) {
  const [courseFilter, setCourseFilter] = useState("all");
  const report = useGradeReport();
  const teacherReport = report.data?.role === "teacher" ? report.data : undefined;
  const filterExists =
    courseFilter === "all" ||
    Boolean(teacherReport?.courses.some((course) => course.course_id === courseFilter));
  const activeFilter = filterExists ? courseFilter : "all";
  const visibleCourseOptions =
    teacherReport?.courses.filter(
      (course) => activeFilter === "all" || course.course_id === activeFilter,
    ) ?? [];
  const courseDetails = useQueries({
    queries: visibleCourseOptions.map((course) => ({
      queryKey: ["analytics", "grade-report", course.course_id],
      queryFn: () => analyticsService.getGradeReport(course.course_id),
    })),
  });
  const courseEntries: TeacherCourseEntry[] = visibleCourseOptions.map((option, index) => {
    const query = courseDetails[index];
    const data = query?.data;
    return {
      option,
      course:
        data?.role === "teacher" && data.selected_course?.course_id === option.course_id
          ? data.selected_course
          : null,
      isPending: query?.isPending ?? true,
      isError: query?.isError ?? false,
      onRetry: () => void query?.refetch(),
    };
  });
  const courseGroups = groupTeacherCourses(courseEntries);
  const selectedCourseData = courseDetails[0]?.data;
  const selectedCourse =
    activeFilter !== "all" &&
    selectedCourseData?.role === "teacher" &&
    selectedCourseData.selected_course?.course_id === activeFilter
      ? selectedCourseData.selected_course
      : null;
  const isFetchingDetails = courseDetails.some((query) => query.isFetching);
  const firstName = name.trim().split(/\s+/)[0] || name;

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow={`Guru · ${firstName}`}
        title="Kelas Saya"
        description="Lihat course yang kamu ampu, siswa terdaftar, tugas, dan rekap nilai dalam satu tempat."
        actions={
          <>
            {selectedCourse ? (
              <WorkbookDownloadButton
                url={`/api/analytics/grade-report?format=xlsx&course_id=${encodeURIComponent(activeFilter)}`}
                fileName="yuupz-buku-nilai-course.xlsx"
                label="Ekspor Excel"
                disabled={report.isFetching || isFetchingDetails}
              />
            ) : null}
            <Button
              variant="outline"
              onClick={() => {
                void report.refetch();
                for (const query of courseDetails) void query.refetch();
              }}
              disabled={report.isFetching || isFetchingDetails}
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-4 ${report.isFetching || isFetchingDetails ? "animate-spin motion-reduce:animate-none" : ""}`}
              />
              Perbarui
            </Button>
            <div className="w-full sm:w-60">
              <SelectField
                id="teacher-course-filter"
                ariaLabel="Filter kelas"
                value={activeFilter}
                onValueChange={setCourseFilter}
                placeholder="Semua kelas"
                variant="filter"
                disabled={!teacherReport?.courses.length || report.isFetching}
                options={[
                  { value: "all", label: "Semua kelas" },
                  ...(teacherReport?.courses.map((course) => ({
                    value: course.course_id,
                    label: courseFilterLabel(course),
                  })) ?? []),
                ]}
              />
            </div>
          </>
        }
      />

      {report.isError ? (
        <div className={styles.errorNotice} role="alert">
          <span>Daftar course belum dapat dimuat.</span>
          <Button variant="outline" onClick={() => void report.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}
      {report.isPending && !report.data ? <ReportLoading /> : null}
      {teacherReport ? (
        !teacherReport.courses.length ? (
          <EmptyPanel
            title="Belum ada kelas yang ditugaskan"
            description="Course akan muncul setelah Admin menempatkanmu sebagai pengajar."
          />
        ) : (
          <div className="space-y-7">
            {courseGroups.map((group) => (
              <section key={group.key} className="min-w-0 space-y-3">
                <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                  <h2 className="break-words text-lg font-semibold tracking-tight text-foreground">
                    {group.className || "Kelas belum tercatat"}
                  </h2>
                  <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                    {group.academicYearName || "Tahun ajaran belum tercatat"}
                  </span>
                </header>
                <div className="grid min-w-0 grid-cols-1 gap-4">
                  {group.courses.map((entry) => (
                    <TeacherCourseWorkspace key={entry.option.course_id} {...entry} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )
      ) : null}
    </div>
  );
}

type TeacherCourseEntry = {
  option: GradeReportCourseOption;
  course: GradeReportCourse | null;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
};

function groupTeacherCourses(entries: TeacherCourseEntry[]) {
  const groups = new Map<
    string,
    {
      key: string;
      className: string;
      academicYearName: string;
      courses: TeacherCourseEntry[];
    }
  >();

  for (const entry of entries) {
    const className = entry.option.class_name;
    const academicYearName = entry.option.academic_year_name;
    const key = `${className}\u0000${academicYearName}`;
    const group = groups.get(key);
    if (group) {
      group.courses.push(entry);
    } else {
      groups.set(key, {
        key,
        className,
        academicYearName,
        courses: [entry],
      });
    }
  }

  return [...groups.values()];
}

function courseFilterLabel(course: GradeReportCourseOption): string {
  const lowerCourseName = course.course_name.toLocaleLowerCase();
  const nameIsAlreadyRepresented = [course.class_name, course.subject_name]
    .filter(Boolean)
    .some((part) => lowerCourseName.includes(part.toLocaleLowerCase()));
  return [
    course.class_name,
    course.subject_name,
    ...(nameIsAlreadyRepresented ? [] : [course.course_name]),
    course.academic_year_name,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function CurriculumTeachersWorkspace() {
  const report = useGradeReport();
  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Kurikulum"
        title="Daftar Guru"
        description="Lihat Guru aktif dan jumlah course yang ditugaskan."
        actions={
          <>
            <WorkbookDownloadButton
              url="/api/analytics/grade-report?format=xlsx&view=teachers"
              fileName="yuupz-daftar-guru.xlsx"
              label="Ekspor Excel"
              disabled={report.isPending || report.isError}
            />
            <Button
              variant="outline"
              onClick={() => void report.refetch()}
              disabled={report.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-4 ${report.isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
              />
              Perbarui
            </Button>
          </>
        }
      />
      {report.isError ? (
        <div className={styles.errorNotice} role="alert">
          <span>Daftar Guru belum dapat dimuat.</span>
          <Button variant="outline" onClick={() => void report.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}
      {report.isPending && !report.data ? <ReportLoading /> : null}
      {report.data?.role === "curriculum_coordinator" ? (
        <TeacherDirectory teachers={report.data.teachers} />
      ) : null}
    </div>
  );
}

export function CurriculumGradeReportWorkspace() {
  const [courseId, setCourseId] = useState("");
  const report = useGradeReport(courseId);
  const curriculum = report.data?.role === "curriculum_coordinator" ? report.data : undefined;
  const selectedCourse =
    curriculum?.selected_course?.course_id === courseId ? curriculum.selected_course : null;

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Kurikulum"
        title="Rekap Akademik"
        description="Tinjau nilai tugas dan ujian yang sudah dibuka per mapel, kelas, dan siswa secara baca-saja."
        actions={
          <>
            {selectedCourse ? (
              <WorkbookDownloadButton
                url={`/api/analytics/grade-report?format=xlsx&course_id=${encodeURIComponent(courseId)}`}
                fileName="yuupz-rekap-akademik-course.xlsx"
                label="Ekspor Excel"
                disabled={report.isFetching}
              />
            ) : null}
            <Button
              variant="outline"
              onClick={() => void report.refetch()}
              disabled={report.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-4 ${report.isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
              />
              Perbarui
            </Button>
          </>
        }
      />
      {report.isError ? (
        <div className={styles.errorNotice} role="alert">
          <span>Rekap akademik belum dapat dimuat.</span>
          <Button variant="outline" onClick={() => void report.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}
      {report.isPending && !report.data ? <ReportLoading /> : null}
      {curriculum ? (
        <CourseReportSection
          role="curriculum_coordinator"
          courses={curriculum.courses}
          courseId={courseId}
          onCourseChange={setCourseId}
          selectedCourse={selectedCourse}
          isFetching={report.isFetching}
          isPending={report.isPending}
          leadership
        />
      ) : null}
    </div>
  );
}

export function HeadmasterSummaryWorkspace() {
  const report = useGradeReport();
  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Kepala Sekolah"
        title="Ringkasan Nilai Tugas"
        description="Lihat jumlah penilaian dan rata-rata tugas per course. Data siswa ditampilkan secara agregat tanpa identitas."
        actions={
          <>
            <WorkbookDownloadButton
              url="/api/analytics/grade-report?format=xlsx"
              fileName="yuupz-ringkasan-nilai-tugas.xlsx"
              label="Ekspor Excel"
              disabled={report.isPending || report.isError}
            />
            <Button
              variant="outline"
              onClick={() => void report.refetch()}
              disabled={report.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-4 ${report.isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
              />
              Perbarui
            </Button>
          </>
        }
      />
      {report.isError ? (
        <div className={styles.errorNotice} role="alert">
          <span>Ringkasan belum dapat dimuat.</span>
          <Button variant="outline" onClick={() => void report.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}
      {report.isPending && !report.data ? <ReportLoading /> : null}
      {report.data?.role === "headmaster" ? (
        <AnonymousGradeSummary rows={report.data.grade_summary} />
      ) : null}
    </div>
  );
}

function GradeReportWorkspace({ name, role }: { name: string; role: ReportRole }) {
  const [courseId, setCourseId] = useState("");
  const report = useGradeReport(courseId);
  const firstName = name.trim().split(/\s+/)[0] || name;
  const courseReport =
    report.data?.role === "teacher" || report.data?.role === "curriculum_coordinator"
      ? report.data
      : undefined;
  const selectedCourse =
    courseReport?.selected_course?.course_id === courseId ? courseReport.selected_course : null;

  const title =
    role === "teacher"
      ? "Buku nilai course"
      : role === "curriculum_coordinator"
        ? "Rekap akademik"
        : "Ringkasan hasil sekolah";
  const description =
    role === "teacher"
      ? "Lihat roster, nilai tugas, dan hasil ujian yang sudah dibuka dari course yang kamu ampu."
      : role === "curriculum_coordinator"
        ? "Tinjau daftar Guru serta nilai tugas dan ujian yang sudah dibuka per mapel, kelas, dan siswa secara baca-saja."
        : "Pantau hasil tugas secara agregat per course. Identitas dan nilai individual siswa tidak ditampilkan.";

  const leadership = role !== "teacher";

  return (
    <div className={leadership ? styles.leadershipDashboard : "space-y-6"}>
      {role === "headmaster" || role === "curriculum_coordinator" ? (
        <LeadershipHero
          name={firstName}
          role={role}
          hasData={report.data?.role === role}
          isFetching={report.isFetching}
          onRefresh={() => void report.refetch()}
        />
      ) : (
        <WorkspacePageHeader
          eyebrow={ROLE_LABELS[role] + (firstName ? " · " + firstName : "")}
          title={title}
          description={description}
          actions={
            <>
              {role === "teacher" && selectedCourse ? (
                <WorkbookDownloadButton
                  url={`/api/analytics/grade-report?format=xlsx&course_id=${encodeURIComponent(courseId)}`}
                  fileName="yuupz-buku-nilai-course.xlsx"
                  label="Ekspor Excel"
                  disabled={report.isFetching}
                />
              ) : null}
              <Button
                variant="outline"
                onClick={() => void report.refetch()}
                disabled={report.isFetching}
              >
                <RefreshCw aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                Perbarui
              </Button>
              <Link
                href="/assignments"
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                Buka tugas <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </>
          }
        />
      )}

      {report.isError ? (
        <div className={styles.errorNotice} role="alert">
          <span>Rekap nilai belum dapat dimuat.</span>
          <Button variant="outline" onClick={() => void report.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}

      {role === "headmaster" || role === "curriculum_coordinator" ? (
        <>
          <LeadershipMetricSection role={role} data={report.data} pending={report.isPending} />
          {report.data?.role === role ? <LeadershipQuickActions role={role} /> : null}
        </>
      ) : null}

      {report.isPending && !report.data ? <ReportLoading /> : null}

      {report.data?.role === "teacher" && courseReport ? (
        <CourseReportSection
          role="teacher"
          courses={courseReport.courses}
          courseId={courseId}
          onCourseChange={setCourseId}
          selectedCourse={selectedCourse}
          isFetching={report.isFetching}
          isPending={report.isPending}
        />
      ) : null}
    </div>
  );
}

function LeadershipHero({
  name,
  role,
  hasData,
  isFetching,
  onRefresh,
}: {
  name: string;
  role: LeadershipRole;
  hasData: boolean;
  isFetching: boolean;
  onRefresh: () => void;
}) {
  const headmaster = role === "headmaster";
  const actionHref = headmaster ? "/headmaster/summary" : "/curriculum/grade-report";
  const actionLabel = headmaster ? "Lihat ringkasan nilai" : "Buka rekap akademik";

  return (
    <section className={styles.hero} aria-labelledby="leadership-dashboard-title">
      <div className={styles.heroCopy}>
        <p className={styles.heroEyebrow}>{ROLE_LABELS[role]} · Dashboard</p>
        <p className={styles.heroGreeting}>Selamat datang,</p>
        <h1 id="leadership-dashboard-title" className={styles.heroTitle}>
          {name}
        </h1>
        <p className={styles.heroDescription}>
          {headmaster
            ? "Pantau ringkasan nilai tugas sekolah secara anonim per course."
            : "Tinjau daftar Guru dan rekap hasil per mapel, kelas, serta siswa."}
        </p>
      </div>
      <div className={`${styles.heroActions} ${!hasData ? styles.heroActionsSolo : ""}`}>
        {hasData ? (
          <Link href={actionHref} className={styles.heroAction}>
            <span className={styles.heroActionIcon}>
              {headmaster ? (
                <ChartNoAxesCombined aria-hidden="true" className="size-4" />
              ) : (
                <BookOpenCheck aria-hidden="true" className="size-4" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{actionLabel}</span>
              <span className="mt-0.5 block text-xs">
                {headmaster ? "Per course" : "Baca-saja"}
              </span>
            </span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </Link>
        ) : null}
        <Button
          variant="outline"
          onClick={onRefresh}
          disabled={isFetching}
          aria-label={`Perbarui ringkasan ${ROLE_LABELS[role]}`}
          className={styles.heroRefresh}
        >
          <RefreshCw
            aria-hidden="true"
            className={`size-4 ${isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
          />
          Perbarui
        </Button>
      </div>
    </section>
  );
}

function LeadershipMetricSection({
  role,
  data,
  pending,
}: {
  role: LeadershipRole;
  data?: GradeReportData;
  pending: boolean;
}) {
  if (!data && !pending) return null;
  if (
    data &&
    !(
      (role === "headmaster" && data.role === "headmaster") ||
      (role === "curriculum_coordinator" && data.role === "curriculum_coordinator")
    )
  ) {
    return null;
  }

  const metrics: { key: string; label: string; value: number; icon: LucideIcon }[] = [];
  if (data?.role === "curriculum_coordinator" && role === "curriculum_coordinator") {
    metrics.push(
      { key: "teachers", label: "Guru aktif", value: data.teachers.length, icon: UsersRound },
      {
        key: "courses",
        label: "Course aktif",
        value: data.courses.length,
        icon: BookOpenCheck,
      },
      {
        key: "assigned-courses",
        label: "Course dengan pengajar",
        value: data.courses.filter((course) => course.teacher_names.length > 0).length,
        icon: ClipboardList,
      },
    );
  }
  if (data?.role === "headmaster" && role === "headmaster") {
    const gradedCount = data.grade_summary.reduce((total, row) => total + row.graded_count, 0);
    metrics.push(
      {
        key: "courses",
        label: "Course dalam rekap",
        value: data.grade_summary.length,
        icon: BookOpenCheck,
      },
      {
        key: "graded",
        label: "Penilaian tugas tercatat",
        value: gradedCount,
        icon: ClipboardList,
      },
      {
        key: "not-graded",
        label: "Course belum dinilai",
        value: data.grade_summary.filter((row) => row.average_percentage === null).length,
        icon: ChartNoAxesCombined,
      },
    );
  }

  return (
    <section className={styles.section} aria-labelledby="leadership-metrics-title">
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.sectionEyebrow}>Data yang tersedia</p>
          <h2 id="leadership-metrics-title" className={styles.sectionTitle}>
            Ringkasan Akademik
          </h2>
        </div>
      </div>
      {!data && pending ? (
        <div
          className={styles.skeletonMetricGrid}
          role="status"
          aria-label="Memuat metrik akademik"
        >
          {[0, 1, 2].map((item) => (
            <div key={item} className={styles.skeletonMetricCard} aria-hidden="true">
              <div className={`${styles.skeleton} ${styles.metricSkeleton}`} />
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.leadershipMetrics}>
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <article key={metric.key} className={styles.metricCard}>
                <span className={styles.metricIcon}>
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <span className={styles.metricCopy}>
                  <span className={styles.metricValue}>{formatMetric(metric.value)}</span>
                  <span className={styles.metricLabel}>{metric.label}</span>
                </span>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function LeadershipQuickActions({ role }: { role: LeadershipRole }) {
  const actions =
    role === "curriculum_coordinator"
      ? [
          {
            href: "/curriculum/teachers",
            label: "Daftar Guru",
            detail: "Lihat Guru dan jumlah course yang diampu",
            icon: UsersRound,
          },
          {
            href: "/curriculum/grade-report",
            label: "Rekap akademik",
            detail: "Tinjau hasil mapel, kelas, dan siswa",
            icon: ChartNoAxesCombined,
          },
          {
            href: "/curriculum/follow-ups",
            label: "Tindak lanjut",
            detail: "Kelola catatan koordinasi pribadi",
            icon: ClipboardList,
          },
        ]
      : [
          {
            href: "/headmaster/summary",
            label: "Ringkasan nilai tugas",
            detail: "Lihat jumlah dan rata-rata per course tanpa identitas siswa",
            icon: ClipboardList,
          },
          {
            href: "/headmaster/evaluations",
            label: "Catatan evaluasi",
            detail: "Kelola catatan evaluasi pribadi",
            icon: BookOpenCheck,
          },
        ];

  return (
    <section className={styles.section} aria-labelledby="leadership-actions-title">
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.sectionEyebrow}>Navigasi ringkasan</p>
          <h2 id="leadership-actions-title" className={styles.sectionTitle}>
            Aksi Cepat {ROLE_LABELS[role]}
          </h2>
        </div>
      </div>
      <ul
        className={`${styles.leadershipActions} ${
          role === "headmaster" ? styles.leadershipActionsSingle : ""
        }`}
      >
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <li key={action.href}>
              <Link
                href={action.href}
                className={`${styles.quickAction} ${styles.leadershipAction}`}
              >
                <span className={styles.quickActionIcon}>
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={styles.quickActionTitle}>{action.label}</span>
                  <span className={styles.quickActionDetail}>{action.detail}</span>
                </span>
                <ArrowRight aria-hidden="true" className={styles.itemArrow} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CourseReportSection({
  role,
  courses,
  courseId,
  onCourseChange,
  selectedCourse,
  isFetching,
  isPending,
  leadership = false,
}: {
  role: "teacher" | "curriculum_coordinator";
  courses: GradeReportCourseOption[];
  courseId: string;
  onCourseChange: (courseId: string) => void;
  selectedCourse: GradeReportCourse | null;
  isFetching: boolean;
  isPending: boolean;
  leadership?: boolean;
}) {
  return (
    <section
      className={leadership ? styles.leadershipCourseReport : "space-y-4"}
      aria-labelledby="course-gradebook-title"
    >
      <div
        className={
          leadership
            ? styles.leadershipCourseSelect
            : "max-w-xl rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
        }
      >
        <label
          htmlFor={`grade-report-course-${role}`}
          className="block text-sm font-semibold text-foreground"
        >
          Pilih course
        </label>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Detail nilai hanya dimuat untuk course yang dipilih.
        </p>
        <div className="mt-3">
          <SelectField
            id={`grade-report-course-${role}`}
            value={courseId}
            onValueChange={onCourseChange}
            placeholder="Pilih course"
            disabled={!courses.length || isFetching}
            options={courses.map((course) => ({
              value: course.course_id,
              label: courseOptionLabel(course),
            }))}
          />
        </div>
      </div>

      <h2 id="course-gradebook-title" className="sr-only">
        Buku nilai course terpilih
      </h2>

      {!courses.length && !isPending ? (
        <EmptyPanel
          title={
            role === "teacher" ? "Belum ada course yang ditugaskan" : "Belum ada course aktif"
          }
          description={
            role === "teacher"
              ? "Course akan muncul setelah Admin menempatkanmu sebagai pengajar."
              : "Rekap per siswa akan tersedia setelah course akademik dibuat."
          }
        />
      ) : null}

      {courses.length > 0 && !selectedCourse && isFetching ? <ReportLoading /> : null}
      {courses.length > 0 && selectedCourse ? (
        role === "teacher" ? (
          <TeacherCourseWorkspace
            key={selectedCourse.course_id}
            option={selectedCourse}
            course={selectedCourse}
            isPending={false}
            isError={false}
            onRetry={() => undefined}
            showClassContext
          />
        ) : (
          <CourseGradebook course={selectedCourse} />
        )
      ) : null}
      {courses.length > 0 && !courseId && !isFetching ? (
        <EmptyPanel
          title={
            role === "teacher"
              ? "Pilih course yang kamu ampu"
              : "Pilih course untuk melihat rekap"
          }
          description="Daftar siswa dan hasil tugas akan tampil setelah course dipilih."
        />
      ) : null}
    </section>
  );
}

function formatMetric(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function TeacherCourseWorkspace({
  option,
  course,
  isPending,
  isError,
  onRetry,
  showClassContext = false,
}: TeacherCourseEntry & { showClassContext?: boolean }) {
  const [view, setView] = useState<"students" | "assignments" | "grades">("students");
  const [selectedStudentId, setSelectedStudentId] = useState<string>();
  const [reviewingSubmission, setReviewingSubmission] = useState<{
    assignment: AssignmentReviewContext;
    submissionId: string;
  }>();
  const views = [
    { id: "students" as const, label: "Siswa" },
    { id: "assignments" as const, label: "Tugas" },
    { id: "grades" as const, label: "Nilai" },
  ];

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <header className="border-b border-border px-4 py-4 sm:px-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
          {option.subject_name || "Mata pelajaran"}
        </p>
        <h2 className="mt-1 break-words text-base font-semibold tracking-tight text-foreground">
          {option.course_name}
        </h2>
        {showClassContext ? (
          <p className="mt-1 text-xs text-muted-foreground">
            {option.class_name || "Kelas belum tercatat"} ·{" "}
            {option.academic_year_name || "Tahun ajaran belum tercatat"}
          </p>
        ) : null}
      </header>

      {!course ? (
        isPending ? (
          <div
            className="space-y-3 px-4 py-5 sm:px-5"
            role="status"
            aria-label={`Memuat ${option.course_name}`}
          >
            <div className="h-4 w-2/5 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          </div>
        ) : (
          <div className="flex flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-sm text-destructive" role="alert">
              {isError ? "Detail course belum dapat dimuat." : "Detail course belum tersedia."}
            </p>
            <Button variant="outline" onClick={onRetry}>
              Coba lagi
            </Button>
          </div>
        )
      ) : (
        <>
          <div
            className="flex flex-wrap gap-2 border-b border-border px-4 py-3 sm:px-5"
            role="group"
            aria-label="Tampilan course"
          >
            {views.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={view === item.id}
                onClick={() => {
                  setView(item.id);
                  if (item.id !== "grades") setReviewingSubmission(undefined);
                }}
                className={`min-h-10 rounded-lg border px-4 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                  view === item.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {view === "students" ? (
            <TeacherStudentList
              students={course.students}
              onViewProgress={(studentId) => {
                setSelectedStudentId(studentId);
                setReviewingSubmission(undefined);
                setView("grades");
              }}
            />
          ) : null}
          {view === "assignments" ? (
            <TeacherCourseAssignments courseId={course.course_id} />
          ) : null}
          {view === "grades" ? (
            <>
              {selectedStudentId ? (
                <div className="flex flex-col gap-2 border-b border-border bg-primary/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <p className="text-sm text-foreground">
                    Progres siswa:{" "}
                    {course.students.find((student) => student.id === selectedStudentId)
                      ?.full_name ?? "Siswa terpilih"}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedStudentId(undefined)}
                  >
                    Lihat semua siswa
                  </Button>
                </div>
              ) : null}
              <CourseGradebook
                course={course}
                showHeader={false}
                studentIdFilter={selectedStudentId}
                onReviewSubmission={(assessment, student, result) => {
                  if (
                    assessment.source_type !== "assignment" ||
                    !assessment.review_context ||
                    !result.submission_id
                  ) {
                    return;
                  }
                  setReviewingSubmission({
                    assignment: {
                      id: assessment.id,
                      course_id: course.course_id,
                      course_name: course.course_name,
                      title: assessment.title,
                      due_at: assessment.review_context.due_at,
                      max_score: assessment.max_score,
                      status: assessment.review_context.status,
                      ...(assessment.review_context.rubric.length
                        ? { rubric: assessment.review_context.rubric }
                        : {}),
                    },
                    submissionId: result.submission_id,
                  });
                }}
              />
              <Dialog
                open={Boolean(reviewingSubmission)}
                onOpenChange={(open) => {
                  if (!open) setReviewingSubmission(undefined);
                }}
              >
                <DialogContent
                  className="max-h-[90dvh] max-w-[calc(100vw-1rem)] overflow-y-auto p-0 sm:max-w-5xl"
                  showCloseButton={false}
                >
                  {reviewingSubmission ? (
                    <AssignmentReviewPanel
                      assignment={reviewingSubmission.assignment}
                      focusSubmissionId={reviewingSubmission.submissionId}
                      onClose={() => setReviewingSubmission(undefined)}
                    />
                  ) : null}
                </DialogContent>
              </Dialog>
            </>
          ) : null}
        </>
      )}
    </section>
  );
}

function TeacherStudentList({
  students,
  onViewProgress,
}: {
  students: GradeReportCourse["students"];
  onViewProgress: (studentId: string) => void;
}) {
  return (
    <section aria-labelledby="teacher-course-students" className="min-w-0">
      <header className="px-4 py-4 sm:px-5">
        <h3 id="teacher-course-students" className="text-sm font-semibold text-foreground">
          Siswa terdaftar
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Daftar ini hanya memuat siswa yang terdaftar pada course terpilih.
        </p>
      </header>
      {students.length ? (
        <ul className="divide-y divide-border border-t border-border">
          {students.map((student) => (
            <li
              key={student.id}
              className="flex min-w-0 flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <UsersRound aria-hidden="true" className="size-4" />
                </span>
                <span className="min-w-0 break-words text-sm font-medium text-foreground">
                  {student.full_name}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="sm:ml-auto"
                onClick={() => onViewProgress(student.id)}
              >
                <ChartNoAxesCombined aria-hidden="true" /> Lihat progres
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyPanel
          title="Belum ada siswa terdaftar"
          description="Siswa akan tampil setelah Admin mengatur enrollment course ini."
          inset={false}
        />
      )}
    </section>
  );
}

function TeacherCourseAssignments({ courseId }: { courseId: string }) {
  const courses = useAllCourses();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AssignmentRecord>();
  const [editorOpen, setEditorOpen] = useState(false);
  const [reviewing, setReviewing] = useState<AssignmentRecord>();
  const assignments = useAssignments({
    courseId,
    search: "",
    page,
    per_page: 10,
  });
  const rows = assignments.data?.data ?? [];
  const totalPages = Math.max(1, assignments.data?.meta.total_pages ?? 1);

  return (
    <section aria-labelledby="teacher-course-assignments" className="min-w-0">
      <header className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <h3 id="teacher-course-assignments" className="text-sm font-semibold text-foreground">
            Tugas course
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Status dan tenggat mengikuti data tugas pada course terpilih.
          </p>
        </div>
        <Link
          href="/assignments"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <ClipboardList aria-hidden="true" className="size-4" />
          Kelola tugas
        </Link>
      </header>

      {assignments.isError ? (
        <div className="mx-4 mb-4 flex flex-col gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 sm:mx-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-destructive" role="alert">
            Daftar tugas course belum dapat dimuat.
          </p>
          <Button variant="outline" onClick={() => void assignments.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}
      {assignments.isPending && !assignments.data ? <ReportLoading /> : null}
      {!assignments.isPending && !assignments.isError && rows.length === 0 ? (
        <EmptyPanel
          title="Belum ada tugas pada course ini"
          description="Tugas course yang dibuat Guru akan muncul di sini."
          inset={false}
        />
      ) : null}

      {rows.length ? (
        <>
          <ul className="divide-y divide-border border-t border-border">
            {rows.map((assignment) => (
              <li
                key={assignment.id}
                className="flex min-w-0 flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5"
              >
                <div className="min-w-0">
                  <span className={courseAssignmentStatusClass(assignment.status)}>
                    {courseAssignmentStatusLabel(assignment.status)}
                  </span>
                  <h4 className="mt-2 break-words text-sm font-semibold text-foreground">
                    {assignment.title}
                  </h4>
                </div>
                <div className="flex min-w-0 flex-col gap-2 sm:items-end">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CalendarClock
                      aria-hidden="true"
                      className="size-4 shrink-0 text-primary"
                    />
                    <span>Tenggat {formatCourseDeadline(assignment.due_at)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    {assignment.status === "draft" &&
                    courses.data?.some((course) => course.id === assignment.course_id) ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditing(assignment);
                          setEditorOpen(true);
                        }}
                      >
                        <PencilLine aria-hidden="true" /> Edit draft
                      </Button>
                    ) : null}
                    {assignment.status !== "draft" ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setReviewing(assignment)}
                      >
                        <Inbox aria-hidden="true" /> Lihat pengumpulan
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
              <p className="text-xs text-muted-foreground">
                Halaman {page} dari {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || assignments.isFetching}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || assignments.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {reviewing ? (
        <div className="border-t border-border p-3 sm:p-5">
          <AssignmentReviewPanel
            assignment={reviewing}
            onClose={() => setReviewing(undefined)}
          />
        </div>
      ) : null}

      {editorOpen ? (
        <AssignmentEditorDialog
          key={editing?.id ?? "new"}
          open
          onOpenChange={setEditorOpen}
          courses={courses.data ?? []}
          assignment={editing}
        />
      ) : null}
    </section>
  );
}

function courseAssignmentStatusClass(status: AssignmentRecord["status"]): string {
  const common = "inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold";
  if (status === "published") return `${common} border-primary/20 bg-primary/10 text-primary`;
  if (status === "draft") return `${common} border-accent/35 bg-accent text-accent-foreground`;
  return `${common} border-border bg-muted text-muted-foreground`;
}

function courseAssignmentStatusLabel(status: AssignmentRecord["status"]): string {
  if (status === "published") return "Dipublikasikan";
  return status === "draft" ? "Draft" : "Ditutup";
}

function formatCourseDeadline(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "belum tersedia";
  return `${new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)} WIB`;
}

function courseOptionLabel(course: GradeReportCourseOption): string {
  return [course.class_name, course.subject_name, course.course_name, course.academic_year_name]
    .filter(Boolean)
    .join(" · ");
}

function CourseGradebook({
  course,
  showHeader = true,
  studentIdFilter,
  onReviewSubmission,
}: {
  course: GradeReportCourse;
  showHeader?: boolean;
  studentIdFilter?: string;
  onReviewSubmission?: (
    assessment: GradeReportCourse["assessments"][number],
    student: GradeReportCourse["students"][number],
    result: GradeReportResult,
  ) => void;
}) {
  const [mobileAssessmentId, setMobileAssessmentId] = useState(course.assessments[0]?.id ?? "");
  const visibleStudents = studentIdFilter
    ? course.students.filter((student) => student.id === studentIdFilter)
    : course.students;
  const activeMobileAssessment =
    course.assessments.find((assessment) => assessment.id === mobileAssessmentId) ??
    course.assessments[0];

  function renderResult(
    student: GradeReportCourse["students"][number],
    assessment: GradeReportCourse["assessments"][number],
    showAction = true,
  ) {
    const result = student.results.find((item) => item.assessment_id === assessment.id);
    const canReview =
      Boolean(onReviewSubmission) &&
      assessment.source_type === "assignment" &&
      Boolean(assessment.review_context && result?.submission_id);
    return (
      <GradeResult
        result={result}
        maxScore={assessment.max_score}
        sourceType={assessment.source_type}
        showAction={showAction}
        studentName={student.full_name}
        assessmentTitle={assessment.title}
        onReview={
          canReview && result
            ? () => onReviewSubmission?.(assessment, student, result)
            : undefined
        }
      />
    );
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      {showHeader ? (
        <header className="border-b border-border px-4 py-4 sm:px-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
            {course.subject_name || "Mata pelajaran"} ·{" "}
            {course.academic_year_name || "Tahun ajaran"}
          </p>
          <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="break-words text-base font-semibold tracking-tight text-foreground">
                {course.course_name}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {course.class_name || "Kelas belum tercatat"}
                {course.teacher_names.length ? " · " + course.teacher_names.join(", ") : ""}
              </p>
            </div>
            <p className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
              {course.students.length} siswa · {course.assessments.length} penilaian terbit
            </p>
          </div>
        </header>
      ) : null}

      {!course.students.length ? (
        <EmptyPanel
          title="Belum ada siswa di course ini"
          description="Daftar siswa akan tampil setelah Admin mengatur enrollment course."
          inset={false}
        />
      ) : !course.assessments.length ? (
        <EmptyPanel
          title="Belum ada penilaian terbit"
          description="Draft tidak ditampilkan. Nilai akan muncul setelah Guru menerbitkan tugas dan siswa mengumpulkan jawaban."
          inset={false}
        />
      ) : (
        <>
          <div
            className="hidden overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:block"
            tabIndex={0}
            aria-label={`Buku nilai ${course.course_name}`}
          >
            <table className="w-full min-w-[880px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Roster siswa dan hasil tugas serta ujian terbit untuk {course.course_name}.
                Nilai berasal dari penilaian yang dipublikasikan; tidak ada rumus nilai rapor di
                halaman ini.
              </caption>
              <thead className="bg-muted/70 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="static! min-w-52 bg-muted px-4 py-3">
                    Siswa
                  </th>
                  {course.assessments.map((assessment) => (
                    <th
                      key={assessment.id}
                      scope="col"
                      className="min-w-36 px-4 py-3 align-top"
                    >
                      <span className="block max-w-48 break-words font-semibold text-foreground">
                        {assessment.title}
                      </span>
                      <span className="mt-1 block font-normal">
                        {assessment.source_type === "assignment" ? "Tugas" : "Ujian online"} ·
                        Maks. {assessment.max_score}
                      </span>
                    </th>
                  ))}
                  <th scope="col" className="min-w-44 bg-muted/70 px-4 py-3 text-center">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((student) => {
                  const reviewActions = course.assessments.flatMap((assessment) => {
                    const result = student.results.find(
                      (item) => item.assessment_id === assessment.id,
                    );
                    const action = gradeReviewAction(assessment, result);
                    return action && result?.submission_id
                      ? [{ assessment, result, action }]
                      : [];
                  });
                  return (
                    <tr key={student.id} className="border-t border-border align-top">
                      <th scope="row" className="static! px-4 py-3.5 text-left font-medium">
                        <span className="block break-words text-foreground">
                          {student.full_name}
                        </span>
                        <span className="mt-1 block break-all text-xs font-normal text-muted-foreground">
                          {student.identifier}
                        </span>
                      </th>
                      {course.assessments.map((assessment) => (
                        <td key={assessment.id} className="px-4 py-3.5">
                          {renderResult(student, assessment, false)}
                        </td>
                      ))}
                      <td className="px-3 py-3.5 text-center">
                        {reviewActions.length ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                size="sm"
                                className="min-h-9"
                                aria-label={`Tindakan untuk ${student.full_name}`}
                              >
                                <ClipboardList aria-hidden="true" />
                                Tinjau ({reviewActions.length})
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-72">
                              <DropdownMenuLabel>Tindakan penilaian</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              {reviewActions.map(({ assessment, result, action }) => (
                                <DropdownMenuItem
                                  key={assessment.id}
                                  onSelect={() =>
                                    onReviewSubmission?.(assessment, student, result)
                                  }
                                  className="items-start py-2.5"
                                >
                                  <ClipboardList aria-hidden="true" className="mt-0.5" />
                                  <span className="min-w-0">
                                    <span className="block font-medium">{action}</span>
                                    <span className="block truncate text-xs text-muted-foreground">
                                      {assessment.title}
                                    </span>
                                  </span>
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 border-t border-border p-4 md:hidden">
            <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
              <span>Penilaian</span>
              <SelectField
                id={`teacher-mobile-assessment-${course.course_id}`}
                ariaLabel={`Pilih penilaian untuk ${course.course_name}`}
                value={activeMobileAssessment?.id ?? ""}
                onValueChange={setMobileAssessmentId}
                placeholder="Pilih penilaian"
                variant="filter"
                options={course.assessments.map((assessment) => ({
                  value: assessment.id,
                  label: `${assessment.title} · ${assessment.source_type === "assignment" ? "Tugas" : "Ujian online"}`,
                }))}
              />
            </label>
            <ul className="divide-y divide-border rounded-xl border border-border bg-background">
              {visibleStudents.map((student) => (
                <li key={student.id} className="flex min-w-0 flex-col gap-2 px-3 py-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-foreground">
                      {student.full_name}
                    </p>
                    <p className="mt-0.5 break-all text-xs text-muted-foreground">
                      {student.identifier}
                    </p>
                  </div>
                  {activeMobileAssessment
                    ? renderResult(student, activeMobileAssessment)
                    : null}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}

function GradeResult({
  result,
  maxScore,
  sourceType,
  showAction = true,
  studentName,
  assessmentTitle,
  onReview,
}: {
  result?: GradeReportResult;
  maxScore: number;
  sourceType: "assignment" | "online_exam";
  showAction?: boolean;
  studentName: string;
  assessmentTitle: string;
  onReview?: () => void;
}) {
  if (!result || result.status === "not_submitted") {
    return (
      <span className="text-xs leading-5 text-muted-foreground">
        {sourceType === "online_exam" ? "Belum mulai" : "Belum mengumpulkan"}
      </span>
    );
  }
  if (result.status === "expired") {
    return <span className="text-xs leading-5 text-muted-foreground">Waktu ujian habis</span>;
  }
  if (result.status === "awaiting_grading") {
    return (
      <GradeResultAction
        status="Belum dinilai"
        action="Nilai"
        accessibleLabel={`Nilai ${studentName} untuk ${assessmentTitle}`}
        onAction={showAction ? onReview : undefined}
      />
    );
  }
  if (result.status === "needs_revision") {
    return (
      <GradeResultAction
        status="Perlu perbaikan"
        action="Lihat umpan balik"
        accessibleLabel={`Lihat umpan balik ${studentName} untuk ${assessmentTitle}`}
        onAction={showAction ? onReview : undefined}
      />
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="font-semibold tabular-nums text-foreground">
        {result.score} <span className="font-normal text-muted-foreground">/ {maxScore}</span>
      </span>
      {showAction && sourceType === "assignment" && onReview ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 border-primary/30 px-2 text-xs text-primary hover:bg-primary/5 hover:text-primary"
          aria-label={`Koreksi nilai ${studentName} untuk ${assessmentTitle}`}
          onClick={onReview}
        >
          Koreksi
        </Button>
      ) : null}
    </div>
  );
}

function gradeReviewAction(
  assessment: GradeReportCourse["assessments"][number],
  result?: GradeReportResult,
): string | null {
  if (
    assessment.source_type !== "assignment" ||
    !assessment.review_context ||
    !result?.submission_id
  )
    return null;
  if (result.status === "awaiting_grading") return "Nilai";
  if (result.status === "needs_revision") return "Lihat umpan balik";
  if (result.status === "graded") return "Koreksi nilai";
  return null;
}

function GradeResultAction({
  status,
  action,
  accessibleLabel,
  onAction,
}: {
  status: string;
  action: string;
  accessibleLabel: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="text-xs leading-5 text-muted-foreground">{status}</span>
      {onAction ? (
        <Button
          type="button"
          variant="default"
          size="sm"
          className="h-8 px-2 text-xs"
          aria-label={accessibleLabel}
          onClick={onAction}
        >
          {action}
        </Button>
      ) : null}
    </div>
  );
}

function TeacherDirectory({ teachers }: { teachers: GradeReportTeacher[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <header className="border-b border-border px-4 py-4 sm:px-5">
        <h2 className="text-base font-semibold tracking-tight text-foreground">Daftar Guru</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Nama Guru aktif dan jumlah course yang ditugaskan. Data akun tidak ditampilkan.
        </p>
      </header>
      {teachers.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[360px] border-collapse text-left text-sm">
            <caption className="sr-only">Guru aktif dan jumlah course yang diampu</caption>
            <thead className="bg-muted/70 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Nama Guru
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Course aktif
                </th>
              </tr>
            </thead>
            <tbody>
              {teachers.map((teacher, index) => (
                <tr key={`${teacher.full_name}-${index}`} className="border-t border-border">
                  <th
                    scope="row"
                    className="break-words px-4 py-3.5 font-medium text-foreground"
                  >
                    {teacher.full_name}
                  </th>
                  <td className="px-4 py-3.5 text-right font-medium tabular-nums text-foreground">
                    {teacher.active_course_count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          Belum ada Guru aktif.
        </p>
      )}
    </section>
  );
}

function AnonymousGradeSummary({ rows }: { rows: GradeSummaryRow[] }) {
  return (
    <section
      id="headmaster-grade-summary"
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
    >
      <header className="border-b border-border px-4 py-4 sm:px-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
          Ringkasan anonim
        </p>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Hasil tugas per course
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Hanya jumlah penilaian dan rata-rata. Nama dan nilai individual siswa tidak
              tersedia.
            </p>
          </div>
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
            {rows.length} course
          </span>
        </div>
      </header>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[580px] border-collapse text-left text-sm">
            <caption className="sr-only">
              Jumlah dan rata-rata hasil tugas per course aktif
            </caption>
            <thead className="bg-muted/70 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Course
                </th>
                <th scope="col" className="px-4 py-3">
                  Kelas · Mapel · Tahun
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Nilai tercatat
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Rata-rata
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.course_id} className="border-t border-border">
                  <th
                    scope="row"
                    className="max-w-64 break-words px-4 py-3.5 font-medium text-foreground"
                  >
                    {row.course_name}
                  </th>
                  <td className="px-4 py-3.5 text-xs text-muted-foreground">
                    {[row.class_name, row.subject_name, row.academic_year_name]
                      .filter(Boolean)
                      .join(" · ") || "Konteks akademik belum tercatat"}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                    {row.graded_count}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-foreground">
                    {row.average_percentage === null
                      ? "Belum dinilai"
                      : `${row.average_percentage}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          Belum ada course aktif untuk diringkas.
        </p>
      )}
    </section>
  );
}

function ReportLoading() {
  return (
    <div
      className="space-y-3 rounded-2xl border border-border bg-card p-5"
      role="status"
      aria-label="Memuat rekap nilai"
    >
      <span className="sr-only">Memuat rekap nilai</span>
      <div
        aria-hidden="true"
        className="h-5 w-40 animate-pulse rounded bg-muted motion-reduce:animate-none"
      />
      <div
        aria-hidden="true"
        className="h-14 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"
      />
    </div>
  );
}

function EmptyPanel({
  title,
  description,
  inset = true,
}: {
  title: string;
  description: string;
  inset?: boolean;
}) {
  return (
    <div
      className={
        (inset ? "m-4 " : "") +
        "rounded-xl border border-dashed border-border bg-background px-4 py-8 text-center"
      }
    >
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mx-auto mt-1 max-w-xl text-sm leading-5 text-muted-foreground">
        {description}
      </p>
    </div>
  );
}
