"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  BookOpenText,
  ChartNoAxesCombined,
  ClipboardList,
  FileQuestion,
  Megaphone,
  RefreshCw,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import { useDashboard } from "@/features/analytics/hooks/use-analytics";
import type { DashboardMetric, DashboardTask } from "@/features/analytics/types/analytics";
import { ROLE_LABELS } from "@/domain/identity/roles";
import styles from "./dashboard-role.module.css";

const TEACHER_METRIC_ORDER = [
  "courses",
  "awaiting_grading",
  "published_materials",
  "published_assignments",
];

const TEACHER_METRIC_ICONS: Record<string, LucideIcon> = {
  courses: BookOpenCheck,
  awaiting_grading: ClipboardList,
  published_materials: BookOpenText,
  published_assignments: FileQuestion,
};

const TEACHER_ACTIONS: {
  href: string;
  label: string;
  detail: string;
  icon: LucideIcon;
}[] = [
  {
    href: "/materials",
    label: "Materi",
    detail: "Unggah dan publikasikan bahan belajar",
    icon: BookOpenText,
  },
  {
    href: "/assignments",
    label: "Tugas",
    detail: "Tinjau kiriman dan beri nilai",
    icon: ClipboardList,
  },
  {
    href: "/practice",
    label: "Kuis latihan",
    detail: "Kelola latihan course",
    icon: FileQuestion,
  },
  {
    href: "/online-exams",
    label: "Ujian online",
    detail: "Atur ujian untuk course",
    icon: ClipboardList,
  },
  {
    href: "/gradebook",
    label: "Buku nilai",
    detail: "Lihat roster dan hasil course",
    icon: ChartNoAxesCombined,
  },
  {
    href: "/announcements",
    label: "Pengumuman",
    detail: "Bagikan informasi course",
    icon: Megaphone,
  },
];

type TeachingCourse = {
  id: string;
  name: string;
  subject: { name: string };
  class_group: { name: string };
};

export function TeacherDashboardWorkspace({ name }: { name: string }) {
  const dashboard = useDashboard();
  const courses = useAllCourses();
  const firstName = name.trim().split(/\s+/)[0] || name;

  return (
    <div className={styles.teacherDashboard}>
      <TeacherHero
        name={firstName}
        courseCount={courses.data?.length}
        isFetching={dashboard.isFetching || courses.isFetching}
        onRefresh={() => {
          void dashboard.refetch();
          void courses.refetch();
        }}
      />

      {dashboard.isError && !dashboard.data ? (
        <div className={styles.errorNotice} role="alert">
          <span>Ringkasan mengajar belum dapat dimuat.</span>
          <Button variant="outline" onClick={() => void dashboard.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}

      <TeacherMetricSection metrics={dashboard.data?.metrics} pending={dashboard.isPending} />
      <TeacherQuickActions />

      <div className={styles.teacherContentGrid}>
        <TeacherTaskQueue
          tasks={dashboard.data?.tasks}
          pending={dashboard.isPending}
          unavailable={dashboard.isError && !dashboard.data}
        />
        <TeacherCourses
          courses={courses.data}
          pending={courses.isPending}
          unavailable={courses.isError}
          onRetry={() => void courses.refetch()}
        />
      </div>
    </div>
  );
}

function TeacherHero({
  name,
  courseCount,
  isFetching,
  onRefresh,
}: {
  name: string;
  courseCount?: number;
  isFetching: boolean;
  onRefresh: () => void;
}) {
  return (
    <section className={styles.hero} aria-labelledby="teacher-dashboard-title">
      <div className={styles.heroCopy}>
        <p className={styles.heroEyebrow}>{ROLE_LABELS.teacher} · Ruang mengajar</p>
        <p className={styles.heroGreeting}>Selamat mengajar,</p>
        <h1 id="teacher-dashboard-title" className={styles.heroTitle}>
          {name}
        </h1>
        <p className={styles.heroDescription}>
          {courseCount === undefined
            ? "Kelola materi, tugas, kuis, dan penilaian course yang kamu ampu."
            : courseCount > 0
              ? `${formatNumber(courseCount)} course aktif yang kamu ampu.`
              : "Belum ada course aktif yang ditugaskan."}
        </p>
      </div>
      <div className={styles.heroActions}>
        <Link href="/assignments" className={styles.heroAction}>
          <span className={styles.heroActionIcon}>
            <ClipboardList aria-hidden="true" className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Buka tugas</span>
            <span className="mt-0.5 block text-xs">Tinjau kiriman siswa</span>
          </span>
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
        <Button
          variant="outline"
          onClick={onRefresh}
          disabled={isFetching}
          aria-label="Perbarui ringkasan mengajar"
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

function TeacherMetricSection({
  metrics,
  pending,
}: {
  metrics?: DashboardMetric[];
  pending: boolean;
}) {
  const selected = TEACHER_METRIC_ORDER.flatMap((key) => {
    const metric = metrics?.find((item) => item.key === key);
    return metric ? [metric] : [];
  });

  return (
    <section className={styles.section} aria-labelledby="teacher-metrics-title">
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.sectionEyebrow}>Aktivitas course</p>
          <h2 id="teacher-metrics-title" className={styles.sectionTitle}>
            Ringkasan Mengajar
          </h2>
        </div>
      </div>
      {pending && !metrics ? (
        <div className={styles.metricGrid} role="status" aria-label="Memuat ringkasan mengajar">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className={styles.metricCard} aria-hidden="true">
              <div className={`${styles.skeleton} ${styles.metricSkeleton}`} />
            </div>
          ))}
        </div>
      ) : selected.length ? (
        <div className={styles.metricGrid}>
          {selected.map((metric) => {
            const Icon = TEACHER_METRIC_ICONS[metric.key] ?? UsersRound;
            return (
              <article key={metric.key} className={styles.metricCard}>
                <span className={styles.metricIcon}>
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <span className={styles.metricCopy}>
                  <span className={styles.metricValue}>{formatNumber(metric.value)}</span>
                  <span className={styles.metricLabel}>{metric.label}</span>
                </span>
              </article>
            );
          })}
        </div>
      ) : (
        <p className={styles.emptyState}>Ringkasan mengajar belum tersedia.</p>
      )}
    </section>
  );
}

function TeacherQuickActions() {
  return (
    <section className={styles.section} aria-labelledby="teacher-actions-title">
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.sectionEyebrow}>Menu course</p>
          <h2 id="teacher-actions-title" className={styles.sectionTitle}>
            Aksi Cepat Guru
          </h2>
        </div>
      </div>
      <ul className={styles.quickActionGrid}>
        {TEACHER_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <li key={action.href}>
              <Link href={action.href} className={styles.quickAction}>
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

function TeacherTaskQueue({
  tasks,
  pending,
  unavailable,
}: {
  tasks?: DashboardTask[];
  pending: boolean;
  unavailable: boolean;
}) {
  const gradingTasks = tasks?.filter((task) => task.kind === "grading") ?? [];

  return (
    <section className={styles.panel} aria-labelledby="teacher-queue-title">
      <header className={styles.panelHeader}>
        <div>
          <p className={styles.sectionEyebrow}>Perlu ditindaklanjuti</p>
          <h2 id="teacher-queue-title" className={styles.sectionTitle}>
            Kiriman Perlu Ditinjau
          </h2>
        </div>
        <Link href="/assignments" className={styles.sectionLink}>
          Semua tugas <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </header>
      {pending && !tasks ? (
        <div
          className={styles.panelBody}
          role="status"
          aria-label="Memuat kiriman untuk dinilai"
        >
          {[0, 1, 2].map((item) => (
            <div key={item} className={`${styles.skeleton} ${styles.taskSkeleton}`} />
          ))}
        </div>
      ) : unavailable ? (
        <p className={styles.panelMessage} role="status">
          Antrean penilaian belum tersedia.
        </p>
      ) : gradingTasks.length ? (
        <ul className={styles.list}>
          {gradingTasks.map((task) => (
            <li key={task.id}>
              <Link href="/assignments" className={styles.taskItem}>
                <span className={styles.taskIcon}>
                  <ClipboardList aria-hidden="true" className="size-[18px]" />
                </span>
                <span className={styles.itemCopy}>
                  <span className={styles.itemMeta}>Perlu dinilai</span>
                  <span className={styles.itemTitle}>{task.title}</span>
                  <span className={styles.itemContext}>{task.context}</span>
                  {task.attention_at ? (
                    <span className={styles.itemContext}>
                      Kiriman terbaru {formatDateTime(task.attention_at)}
                    </span>
                  ) : null}
                </span>
                <span className={styles.taskCount}>{formatNumber(task.count)} kiriman</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.emptyPanel}>
          <h3 className="text-sm font-semibold">Belum ada kiriman yang menunggu penilaian</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Kiriman siswa dari tugas yang kamu ampu akan muncul di sini.
          </p>
          <Link href="/assignments" className={styles.inlineLink}>
            Buka tugas <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      )}
    </section>
  );
}

function TeacherCourses({
  courses,
  pending,
  unavailable,
  onRetry,
}: {
  courses?: TeachingCourse[];
  pending: boolean;
  unavailable: boolean;
  onRetry: () => void;
}) {
  return (
    <section className={styles.panel} aria-labelledby="teacher-courses-title">
      <header className={styles.panelHeader}>
        <div>
          <p className={styles.sectionEyebrow}>Kelas yang diampu</p>
          <h2 id="teacher-courses-title" className={styles.sectionTitle}>
            Course Saya
          </h2>
        </div>
        <Link href="/materials" className={styles.sectionLink}>
          Materi <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </header>
      {pending ? (
        <div className={styles.panelBody} role="status" aria-label="Memuat course yang diampu">
          {[0, 1, 2].map((item) => (
            <div key={item} className={`${styles.skeleton} ${styles.courseSkeleton}`} />
          ))}
        </div>
      ) : unavailable ? (
        <div className={styles.inlineError} role="alert">
          <span>Course belum dapat dimuat.</span>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      ) : courses?.length ? (
        <ul className={styles.list}>
          {courses.slice(0, 5).map((course) => (
            <li key={course.id}>
              <div className={styles.courseItem}>
                <span className={styles.courseIcon}>
                  <BookOpenCheck aria-hidden="true" className="size-[18px]" />
                </span>
                <span className={styles.itemCopy}>
                  <span className={styles.itemTitle}>{course.name}</span>
                  <span className={styles.itemContext}>
                    {course.subject.name} · {course.class_group.name}
                  </span>
                </span>
              </div>
            </li>
          ))}
          {courses.length > 5 ? (
            <li className={styles.moreCourses}>
              +{formatNumber(courses.length - 5)} course lainnya
            </li>
          ) : null}
        </ul>
      ) : (
        <div className={styles.emptyPanel}>
          <h3 className="text-sm font-semibold">Belum ada course yang ditugaskan</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Course akan tampil setelah Admin menempatkanmu sebagai pengajar.
          </p>
        </div>
      )}
    </section>
  );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(date) + " WIB"
  );
}
