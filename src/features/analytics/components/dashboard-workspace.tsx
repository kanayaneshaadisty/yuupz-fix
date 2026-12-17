"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  BookOpenText,
  CalendarDays,
  ChartNoAxesCombined,
  Clock3,
  ClipboardList,
  FileQuestion,
  GraduationCap,
  Megaphone,
  RefreshCw,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { WorkbookDownloadButton } from "@/components/workspace/workbook-download-button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import { ROLE_LABELS, type Role } from "@/domain/identity/roles";
import { useDashboard } from "@/features/analytics/hooks/use-analytics";
import type {
  DashboardMetric,
  DashboardTask,
  GradeSummaryRow,
} from "@/features/analytics/types/analytics";
import { useLearningCalendar } from "@/features/learning/hooks/use-learning";
import type { LearningCalendarEvent } from "@/features/learning/types/learning";
import { todayInWib, wibDate, wibTime } from "@/features/learning/lib/calendar-format";
import styles from "./dashboard-admin.module.css";
import studentStyles from "./dashboard-student.module.css";

const subscribeToWibDate = () => () => {};
const getWibTodayKey = () => wibDate(todayInWib());
const getServerTodayKey = () => "";

type LearningDashboardRole = Extract<Role, "admin" | "teacher" | "student">;

const METRIC_ICONS: Record<string, LucideIcon> = {
  active_teachers: UsersRound,
  active_students: UsersRound,
  active_courses: BookOpenCheck,
  courses: BookOpenCheck,
  published_materials: BookOpenText,
  published_assignments: ClipboardList,
  awaiting_grading: ClipboardList,
  assignments_to_submit: ClipboardList,
  graded_assignments: ChartNoAxesCombined,
  completed_materials: BookOpenText,
};

const SHORTCUTS: Record<
  LearningDashboardRole,
  { href: string; label: string; detail: string; icon: LucideIcon }[]
> = {
  admin: [
    {
      href: "/users",
      label: "Pengguna",
      detail: "Kelola akun guru & siswa",
      icon: UsersRound,
    },
    {
      href: "/academics",
      label: "Akademik",
      detail: "Atur kelas, mapel, dan course",
      icon: BookOpenCheck,
    },
  ],
  teacher: [
    {
      href: "/materials",
      label: "Materi",
      detail: "Susun dan publikasikan bahan belajar",
      icon: BookOpenText,
    },
    {
      href: "/assignments",
      label: "Tugas",
      detail: "Tinjau kiriman dan beri nilai",
      icon: ClipboardList,
    },
    {
      href: "/gradebook",
      label: "Buku nilai",
      detail: "Lihat roster dan nilai course",
      icon: ChartNoAxesCombined,
    },
    {
      href: "/practice",
      label: "Kuis latihan",
      detail: "Buat latihan untuk course",
      icon: FileQuestion,
    },
    {
      href: "/announcements",
      label: "Pengumuman",
      detail: "Bagikan informasi ke course",
      icon: Megaphone,
    },
  ],
  student: [
    {
      href: "/student/materials",
      label: "Materi",
      detail: "Buka bahan belajar course",
      icon: BookOpenText,
    },
    {
      href: "/student/assignments",
      label: "Tugas",
      detail: "Kumpulkan jawaban dan lihat feedback",
      icon: ClipboardList,
    },
    {
      href: "/student/practice",
      label: "Kuis latihan",
      detail: "Latih pemahaman materi",
      icon: FileQuestion,
    },
    {
      href: "/student/online-exams",
      label: "Ujian online",
      detail: "Lihat ujian dari course yang diikuti",
      icon: ClipboardList,
    },
    {
      href: "/learning-calendar",
      label: "Kalender belajar",
      detail: "Lihat tenggat dan agenda",
      icon: CalendarDays,
    },
  ],
};

const DASHBOARD_COPY: Record<
  LearningDashboardRole,
  { title: string; description: string; action: string; actionHref: string }
> = {
  admin: {
    title: "Ringkasan sekolah",
    description: "Kelola ruang belajar dan pantau rekap nilai tanpa membuka nilai per siswa.",
    action: "Kelola pengguna",
    actionHref: "/users",
  },
  teacher: {
    title: "Meja mengajar",
    description: "Mulai dari kiriman yang perlu dinilai, lalu lanjutkan pekerjaan course.",
    action: "Buka tugas",
    actionHref: "/assignments",
  },
  student: {
    title: "Ruang belajarmu",
    description: "Lanjutkan dari tugas yang perlu dikumpulkan atau buka materi course.",
    action: "Lihat tugas",
    actionHref: "/student/assignments",
  },
};

export function DashboardWorkspace({
  name,
  role,
}: {
  name: string;
  role: LearningDashboardRole;
}) {
  const dashboard = useDashboard();
  const copy = DASHBOARD_COPY[role];
  const firstName = name.trim().split(/\s+/)[0] || name;

  return (
    <div
      className={
        role === "admin"
          ? `${styles.adminDashboard} space-y-6`
          : role === "student"
            ? studentStyles.studentDashboard
            : "space-y-6"
      }
    >
      {role === "admin" ? (
        <AdminHero
          name={firstName}
          isFetching={dashboard.isFetching}
          onRefresh={() => void dashboard.refetch()}
        />
      ) : role === "student" ? null : (
        <WorkspacePageHeader
          eyebrow={ROLE_LABELS[role] + (firstName ? " · " + firstName : "")}
          title={copy.title}
          description={copy.description}
          actions={
            <>
              <Button
                variant="outline"
                onClick={() => void dashboard.refetch()}
                disabled={dashboard.isFetching}
              >
                <RefreshCw aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                Perbarui
              </Button>
              <Link
                href={copy.actionHref}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                {copy.action}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </>
          }
        />
      )}

      {dashboard.isError && !dashboard.data ? (
        <div
          className="flex flex-col gap-3 rounded-xl border border-brand-coral-border bg-brand-coral-soft p-4 text-sm text-brand-coral-foreground sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <span>Ringkasan belum dapat dimuat.</span>
          <Button variant="outline" onClick={() => void dashboard.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}

      {role === "admin" ? (
        <AdminDashboardContent
          metrics={dashboard.data?.metrics}
          gradeRows={dashboard.data?.grade_summary ?? []}
          pending={dashboard.isPending}
          hasData={Boolean(dashboard.data)}
          hasError={dashboard.isError}
        />
      ) : role === "student" ? (
        <StudentDashboardContent
          name={name}
          metrics={dashboard.data?.metrics}
          tasks={dashboard.data?.tasks}
          pending={dashboard.isPending}
          unavailable={dashboard.isError && !dashboard.data}
          isFetching={dashboard.isFetching}
          onRefresh={() => void dashboard.refetch()}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(17rem,0.8fr)]">
            <TaskQueue
              role="teacher"
              tasks={dashboard.data?.tasks}
              pending={dashboard.isPending}
              unavailable={dashboard.isError && !dashboard.data}
            />
            <ShortcutRail role="teacher" />
          </div>
          <MetricStrip
            metrics={dashboard.data?.metrics}
            pending={dashboard.isPending}
            role="teacher"
          />
        </div>
      )}
    </div>
  );
}

const STUDENT_METRIC_ORDER = ["courses", "assignments_to_submit", "graded_assignments"];

function StudentDashboardContent({
  name,
  metrics,
  tasks,
  pending,
  unavailable,
  isFetching,
  onRefresh,
}: {
  name: string;
  metrics?: DashboardMetric[];
  tasks?: DashboardTask[];
  pending: boolean;
  unavailable: boolean;
  isFetching: boolean;
  onRefresh: () => void;
}) {
  const todayKey = useSyncExternalStore(subscribeToWibDate, getWibTodayKey, getServerTodayKey);

  const agenda = useLearningCalendar(todayKey, todayKey);

  return (
    <>
      <StudentHero
        name={name}
        hasPendingTasks={Boolean(tasks?.some((task) => task.kind === "assignment"))}
        isFetching={isFetching}
        onRefresh={() => {
          onRefresh();
          if (todayKey) void agenda.refetch();
        }}
      />
      <StudentMetricSection metrics={metrics} pending={pending} />
      <div className={studentStyles.studentContentGrid}>
        <StudentAgenda
          dateReady={Boolean(todayKey)}
          events={agenda.data ?? []}
          pending={agenda.isPending}
          unavailable={agenda.isError}
          onRetry={() => void agenda.refetch()}
        />
        <StudentDeadlines tasks={tasks} pending={pending} unavailable={unavailable} />
      </div>
      <StudentShortcuts />
    </>
  );
}

function StudentHero({
  name,
  hasPendingTasks,
  isFetching,
  onRefresh,
}: {
  name: string;
  hasPendingTasks: boolean;
  isFetching: boolean;
  onRefresh: () => void;
}) {
  const displayName = name.trim();
  const actionHref = hasPendingTasks ? "/student/assignments" : "/student/materials";
  const actionLabel = hasPendingTasks ? "Lihat tugas berikutnya" : "Buka materi course";
  const ActionIcon = hasPendingTasks ? ClipboardList : BookOpenText;

  return (
    <section aria-labelledby="student-dashboard-title" className={studentStyles.hero}>
      <div className={studentStyles.heroCopy}>
        <p className={studentStyles.heroEyebrow}>Ruang belajar siswa</p>
        <p className={studentStyles.heroGreeting}>Selamat belajar!</p>
        <h1 id="student-dashboard-title" className={studentStyles.heroTitle}>
          {displayName ? `Halo, ${displayName}` : "Selamat datang"}
        </h1>
        <p className={studentStyles.heroDescription}>
          Materi, tugas, kuis, dan ujian dari course yang kamu ikuti.
        </p>
      </div>
      <div className={studentStyles.heroActions}>
        <Link href={actionHref} className={studentStyles.heroContinue}>
          <span className={studentStyles.heroContinueIcon}>
            <ActionIcon aria-hidden="true" className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{actionLabel}</span>
            <span className="mt-0.5 block text-xs">
              {hasPendingTasks ? "Tinjau tugas course yang diikuti" : "Lanjutkan belajar"}
            </span>
          </span>
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
        <Button
          variant="outline"
          onClick={onRefresh}
          disabled={isFetching}
          aria-label="Perbarui ringkasan belajar dan agenda"
          className={studentStyles.heroRefresh}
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

function StudentMetricSection({
  metrics,
  pending,
}: {
  metrics?: DashboardMetric[];
  pending: boolean;
}) {
  const orderedMetrics = STUDENT_METRIC_ORDER.flatMap((key) => {
    const metric = metrics?.find((item) => item.key === key);
    return metric ? [metric] : [];
  });

  return (
    <section aria-labelledby="student-metrics-title" className={studentStyles.section}>
      <div className={studentStyles.sectionHeading}>
        <div>
          <p className={studentStyles.sectionEyebrow}>Aktivitas belajarmu</p>
          <h2 id="student-metrics-title" className={studentStyles.sectionTitle}>
            Ringkasan Akademik
          </h2>
        </div>
      </div>
      {pending && !metrics ? (
        <div
          className={studentStyles.metricGrid}
          role="status"
          aria-label="Memuat ringkasan akademik"
        >
          {[0, 1, 2].map((item) => (
            <div key={item} className={studentStyles.metricCard} aria-hidden="true">
              <div className={`${studentStyles.skeleton} ${studentStyles.metricSkeleton}`} />
            </div>
          ))}
        </div>
      ) : orderedMetrics.length ? (
        <div className={studentStyles.metricGrid}>
          {orderedMetrics.map((metric, index) => {
            const Icon = METRIC_ICONS[metric.key] ?? ChartNoAxesCombined;
            return (
              <article
                key={metric.key}
                className={`${studentStyles.metricCard} ${
                  orderedMetrics.length === 3 && index === 2 ? studentStyles.metricWide : ""
                }`}
              >
                <span className={studentStyles.metricIcon}>
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <span className={studentStyles.metricCopy}>
                  <span className={studentStyles.metricValue}>
                    {formatNumber(metric.value)}
                  </span>
                  <span className={studentStyles.metricLabel}>{metric.label}</span>
                </span>
              </article>
            );
          })}
        </div>
      ) : (
        <p className={studentStyles.emptyState}>Ringkasan akademik belum tersedia.</p>
      )}
    </section>
  );
}

function StudentAgenda({
  dateReady,
  events,
  pending,
  unavailable,
  onRetry,
}: {
  dateReady: boolean;
  events: LearningCalendarEvent[];
  pending: boolean;
  unavailable: boolean;
  onRetry: () => void;
}) {
  const isLoading = !dateReady || pending;

  return (
    <section aria-labelledby="student-agenda-title" className={studentStyles.panel}>
      <header className={studentStyles.panelHeader}>
        <div className="min-w-0">
          <p className={studentStyles.sectionEyebrow}>Agenda course</p>
          <h2 id="student-agenda-title" className={studentStyles.sectionTitle}>
            Agenda Hari Ini
          </h2>
        </div>
        <Link href="/learning-calendar" className={studentStyles.sectionLink}>
          Kalender <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </header>
      {isLoading ? (
        <div
          className={studentStyles.panelBody}
          role="status"
          aria-label="Memuat agenda hari ini"
        >
          {[0, 1].map((item) => (
            <div
              key={item}
              className={`${studentStyles.skeleton} ${studentStyles.agendaSkeleton}`}
            />
          ))}
        </div>
      ) : unavailable ? (
        <div className={studentStyles.inlineError} role="alert">
          <p>Agenda belum dapat dimuat.</p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      ) : events.length ? (
        <ul className={studentStyles.agendaList}>
          {events.slice(0, 4).map((event) => (
            <StudentAgendaRow key={`${event.kind}-${event.id}`} event={event} />
          ))}
        </ul>
      ) : (
        <div className={studentStyles.compactEmpty}>
          <CalendarDays aria-hidden="true" className={studentStyles.emptyIcon} />
          <div>
            <h3 className="text-sm font-semibold">Belum ada agenda untuk hari ini</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Tenggat dan pengumuman course akan muncul di sini.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

function StudentAgendaRow({ event }: { event: LearningCalendarEvent }) {
  const isAssignment = event.kind === "assignment_due";
  const Icon = isAssignment ? ClipboardList : Megaphone;

  return (
    <li>
      <Link href={event.href} className={studentStyles.agendaItem}>
        <span className={studentStyles.agendaTime}>
          <span>{wibTime(event.starts_at)}</span>
          <span>WIB</span>
        </span>
        <span className={studentStyles.itemIcon}>
          <Icon aria-hidden="true" className="size-[18px]" />
        </span>
        <span className={studentStyles.itemCopy}>
          <span className={studentStyles.itemMeta}>
            {isAssignment ? "Tenggat tugas" : "Pengumuman"}
          </span>
          <span className={studentStyles.itemTitle}>{event.title}</span>
          <span className={studentStyles.itemContext}>{event.course_name}</span>
        </span>
        <ArrowRight aria-hidden="true" className={studentStyles.itemArrow} />
      </Link>
    </li>
  );
}

function StudentDeadlines({
  tasks,
  pending,
  unavailable,
}: {
  tasks?: DashboardTask[];
  pending: boolean;
  unavailable: boolean;
}) {
  const assignments = tasks?.filter((task) => task.kind === "assignment") ?? [];

  return (
    <section aria-labelledby="student-deadlines-title" className={studentStyles.panel}>
      <header className={studentStyles.panelHeader}>
        <div className="min-w-0">
          <p className={studentStyles.sectionEyebrow}>Yang perlu diselesaikan</p>
          <h2 id="student-deadlines-title" className={studentStyles.sectionTitle}>
            Pengingat Tenggat Terdekat
          </h2>
        </div>
        <span className={studentStyles.panelIcon}>
          <Clock3 aria-hidden="true" className="size-[18px]" />
        </span>
      </header>
      {pending && !tasks ? (
        <div
          className={studentStyles.panelBody}
          role="status"
          aria-label="Memuat tenggat tugas"
        >
          {[0, 1].map((item) => (
            <div
              key={item}
              className={`${studentStyles.skeleton} ${studentStyles.deadlineSkeleton}`}
            />
          ))}
        </div>
      ) : unavailable ? (
        <p className={studentStyles.panelMessage} role="status">
          Tugas belum tersedia. Coba perbarui ringkasan.
        </p>
      ) : assignments.length ? (
        <ul className={studentStyles.deadlineList}>
          {assignments.slice(0, 4).map((task) => (
            <StudentDeadlineRow key={task.id} task={task} />
          ))}
        </ul>
      ) : (
        <div className={studentStyles.compactEmpty}>
          <span className={studentStyles.emptyIconTile}>
            <ClipboardList aria-hidden="true" className="size-[18px]" />
          </span>
          <div>
            <h3 className="text-sm font-semibold">Tidak ada tugas yang perlu dikumpulkan</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Materi dan aktivitas course tetap bisa dibuka kapan saja.
            </p>
            <Link href="/student/materials" className={studentStyles.inlineLink}>
              Buka materi <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      )}
      {!unavailable && assignments.length ? (
        <footer className={studentStyles.panelFooter}>
          <Link href="/student/assignments" className={studentStyles.sectionLink}>
            Semua tugas <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </footer>
      ) : null}
    </section>
  );
}

function StudentDeadlineRow({ task }: { task: DashboardTask }) {
  const overdue = task.status === "overdue";

  return (
    <li>
      <Link href="/student/assignments" className={studentStyles.deadlineItem}>
        <span className={studentStyles.deadlineIcon}>
          <ClipboardList aria-hidden="true" className="size-[18px]" />
        </span>
        <span className={studentStyles.itemCopy}>
          <span className={studentStyles.itemTitle}>{task.title}</span>
          <span className={studentStyles.itemContext}>{task.context}</span>
          {task.attention_at ? (
            <span className={studentStyles.deadlineDate}>
              Tenggat {formatDateTime(task.attention_at)}
            </span>
          ) : null}
        </span>
        <span
          className={`${studentStyles.statusPill} ${overdue ? studentStyles.statusOverdue : ""}`}
        >
          {overdue ? "Terlambat" : "Belum dikumpulkan"}
        </span>
      </Link>
    </li>
  );
}

function StudentShortcuts() {
  return (
    <section
      aria-labelledby="student-shortcuts-title"
      className={studentStyles.shortcutSection}
    >
      <div className={studentStyles.panelHeader}>
        <div>
          <p className={studentStyles.sectionEyebrow}>Akses cepat</p>
          <h2 id="student-shortcuts-title" className={studentStyles.sectionTitle}>
            Langkah Lain
          </h2>
        </div>
      </div>
      <ul className={studentStyles.shortcutGrid}>
        {SHORTCUTS.student.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link href={item.href} className={studentStyles.shortcutCard}>
                <span className={studentStyles.shortcutIcon}>
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={studentStyles.shortcutTitle}>{item.label}</span>
                  <span className={studentStyles.shortcutDetail}>{item.detail}</span>
                </span>
                <ArrowRight aria-hidden="true" className={studentStyles.itemArrow} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const ADMIN_METRIC_ICONS: Record<string, LucideIcon> = {
  active_teachers: UsersRound,
  active_students: GraduationCap,
  active_courses: BookOpenCheck,
};

function AdminHero({
  name,
  isFetching,
  onRefresh,
}: {
  name: string;
  isFetching: boolean;
  onRefresh: () => void;
}) {
  return (
    <section aria-labelledby="admin-dashboard-title" className={styles.hero}>
      <div className="relative z-10 flex items-start justify-between gap-3 sm:gap-6">
        <div className="min-w-0">
          <p className={styles.heroEyebrow}>Administrator sekolah</p>
          <h1
            id="admin-dashboard-title"
            className="mt-2 font-heading text-[1.55rem] font-semibold leading-tight tracking-[-0.035em] text-white sm:text-[1.8rem]"
          >
            Halo, {name}
          </h1>
          <p className={styles.heroDescription}>
            Kelola pengguna, akademik, dan rekap nilai sekolah dari satu tempat.
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={onRefresh}
          disabled={isFetching}
          aria-label="Perbarui ringkasan sekolah"
          className={`${styles.heroRefresh} min-h-11 min-w-11 sm:h-11 sm:w-auto sm:px-3`}
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          <span className="sr-only sm:not-sr-only">Perbarui</span>
        </Button>
      </div>
    </section>
  );
}

function AdminDashboardContent({
  metrics,
  gradeRows,
  pending,
  hasData,
  hasError,
}: {
  metrics?: DashboardMetric[];
  gradeRows: GradeSummaryRow[];
  pending: boolean;
  hasData: boolean;
  hasError: boolean;
}) {
  return (
    <div className="space-y-6">
      <AdminMetricSection metrics={metrics} pending={pending} />
      <div className={styles.dashboardLayout}>
        <AdminQuickActions />
        {hasData ? (
          <GradeSummary rows={gradeRows} />
        ) : pending ? (
          <GradeSummarySkeleton />
        ) : null}
      </div>
      {hasError && hasData ? (
        <p className="text-xs" style={{ color: "var(--admin-muted)" }} role="status">
          Rekap menampilkan data terakhir yang berhasil dimuat.
        </p>
      ) : null}
    </div>
  );
}

function AdminMetricSection({
  metrics,
  pending,
}: {
  metrics?: DashboardMetric[];
  pending: boolean;
}) {
  return (
    <section aria-labelledby="admin-metrics-title" className="space-y-3">
      <h2 id="admin-metrics-title" className="text-lg font-semibold tracking-tight">
        Metrik utama sekolah
      </h2>
      {pending && !metrics ? (
        <div
          className="grid grid-cols-2 gap-3 md:grid-cols-3"
          role="status"
          aria-label="Memuat metrik sekolah"
        >
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className={`${styles.metricCard} ${item === 2 ? styles.metricWide : ""}`}
              aria-hidden="true"
            >
              <div
                className={`${styles.metricIcon} animate-pulse bg-slate-100 motion-reduce:animate-none`}
              />
              <div className={styles.metricCopy}>
                <div className="h-8 w-16 animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none" />
                <div className="mt-2 h-4 w-24 animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
      ) : metrics?.length ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {metrics.map((metric, index) => {
            const Icon = ADMIN_METRIC_ICONS[metric.key] ?? ChartNoAxesCombined;
            const iconSurface =
              metric.key === "active_teachers"
                ? styles.iconBlue
                : metric.key === "active_students"
                  ? styles.iconIce
                  : styles.iconLavender;
            return (
              <article
                key={metric.key}
                className={`${styles.metricCard} ${index === 2 ? styles.metricWide : ""}`}
              >
                <span className={`${styles.metricIcon} ${iconSurface}`}>
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <span className={styles.metricCopy}>
                  <p className={styles.metricValue}>{formatNumber(metric.value)}</p>
                  <p className={styles.metricLabel}>{metric.label}</p>
                </span>
              </article>
            );
          })}
        </div>
      ) : (
        <p
          className="rounded-2xl border border-dashed bg-white px-4 py-5 text-sm"
          style={{ borderColor: "var(--admin-border)", color: "var(--admin-muted)" }}
        >
          Metrik sekolah belum tersedia.
        </p>
      )}
    </section>
  );
}

function AdminQuickActions() {
  return (
    <section aria-labelledby="admin-shortcuts-title" className="min-w-0 space-y-3">
      <h2 id="admin-shortcuts-title" className="text-lg font-semibold tracking-tight">
        Aksi cepat Admin
      </h2>
      <ul className={styles.quickActionList}>
        {SHORTCUTS.admin.map((item, index) => {
          const Icon = item.icon;
          const iconSurface = index === 0 ? styles.iconBlue : styles.iconIce;
          return (
            <li key={item.href} className="min-w-0">
              <Link href={item.href} className={`${styles.actionCard} group`}>
                <span className={`${styles.actionIcon} ${iconSurface}`}>
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={styles.actionTitle}>{item.label}</span>
                  <span className={styles.actionDetail}>{item.detail}</span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="hidden size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none sm:block"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MetricStrip({
  metrics,
  pending,
  role,
}: {
  metrics?: DashboardMetric[];
  pending: boolean;
  role: LearningDashboardRole;
}) {
  const columns = role === "admin" ? "sm:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-4";
  if (pending && !metrics) {
    return (
      <div
        className={
          "grid gap-px overflow-hidden rounded-xl border border-border bg-border " + columns
        }
        role="status"
        aria-label="Memuat ringkasan"
      >
        <span className="sr-only">Memuat ringkasan</span>
        {Array.from({ length: role === "admin" ? 3 : 4 }, (_, item) => (
          <div key={item} className="h-[84px] bg-card p-4">
            <div
              aria-hidden="true"
              className="h-full animate-pulse rounded-md bg-muted motion-reduce:animate-none"
            />
          </div>
        ))}
      </div>
    );
  }
  if (!metrics?.length) return null;

  return (
    <section
      aria-label="Ringkasan aktivitas"
      className={
        "grid gap-px overflow-hidden rounded-xl border border-border bg-border " + columns
      }
    >
      {metrics.map((metric) => {
        const Icon = METRIC_ICONS[metric.key] ?? ChartNoAxesCombined;
        return (
          <article key={metric.key} className="min-w-0 bg-card px-4 py-4 sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
              <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
            </div>
            <p className="mt-3 text-[26px] font-semibold leading-none tracking-[-0.04em] tabular-nums">
              {formatNumber(metric.value)}
            </p>
          </article>
        );
      })}
    </section>
  );
}

function GradeSummarySkeleton() {
  return (
    <section
      aria-labelledby="grade-summary-loading-title"
      className={styles.gradePanel}
      role="status"
      aria-label="Memuat rekap nilai lintas kelas"
    >
      <header className="px-4 py-4 sm:px-5">
        <p className={styles.sectionEyebrow}>Ringkasan akademik</p>
        <h2
          id="grade-summary-loading-title"
          className="mt-1 text-base font-semibold tracking-tight"
        >
          Rekap nilai lintas kelas
        </h2>
      </header>
      <div className="space-y-3 p-4 pt-0 sm:px-5">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className={`${styles.gradeSkeletonRow} animate-pulse motion-reduce:animate-none`}
            aria-hidden="true"
          />
        ))}
      </div>
    </section>
  );
}

function GradeSummary({ rows }: { rows: GradeSummaryRow[] }) {
  return (
    <section aria-labelledby="grade-summary-title" className={styles.gradePanel}>
      <header
        className="border-b px-4 py-4 sm:px-5"
        style={{ borderColor: "var(--admin-border)" }}
      >
        <p className={styles.sectionEyebrow}>Ringkasan akademik</p>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 id="grade-summary-title" className="text-base font-semibold tracking-tight">
              Rekap nilai lintas kelas
            </h2>
            <p className={styles.sectionDescription}>
              Rata-rata tugas yang sudah dinilai untuk setiap course. Nama siswa tidak
              ditampilkan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <WorkbookDownloadButton
              url="/api/analytics/dashboard?format=xlsx"
              fileName="yuupz-rekap-tugas-lintas-kelas.xlsx"
              label="Ekspor Excel"
            />
            <p className={styles.summaryCount}>{formatNumber(rows.length)} course</p>
          </div>
        </div>
      </header>
      {rows.length ? (
        <>
          <div
            className="hidden overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:block"
            tabIndex={0}
            aria-label="Rekap nilai per course"
          >
            <table className="w-full min-w-[440px] border-collapse text-left">
              <caption className="sr-only">
                Jumlah tugas yang sudah dinilai dan rata-rata nilai per course aktif.
              </caption>
              <thead className={styles.tableHead}>
                <tr>
                  <th scope="col" className="px-3 py-3 sm:px-4">
                    Course
                  </th>
                  <th scope="col" className="px-3 py-3 text-right sm:px-4">
                    Tugas dinilai
                  </th>
                  <th scope="col" className="px-3 py-3 text-right sm:px-4">
                    Rata-rata
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.course_id} className={styles.tableRow}>
                    <th scope="row" className="max-w-[32rem] px-3 py-3.5 text-left sm:px-4">
                      <span className={`block ${styles.courseName}`}>{row.course_name}</span>
                      <span className={`block ${styles.courseMeta}`}>
                        {[row.class_name, row.subject_name, row.academic_year_name]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </th>
                    <td className={`px-3 py-3.5 text-right ${styles.tableValue} sm:px-4`}>
                      {formatNumber(row.graded_count)}
                    </td>
                    <td
                      className={`px-3 py-3.5 text-right font-semibold ${styles.tableValue} sm:px-4`}
                    >
                      {row.average_percentage === null ? (
                        <span className="font-normal" style={{ color: "var(--admin-muted)" }}>
                          Belum dinilai
                        </span>
                      ) : (
                        formatPercent(row.average_percentage) + "%"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="sm:hidden">
            {rows.map((row) => (
              <li key={row.course_id} className={styles.mobileGradeItem}>
                <p className={styles.courseName}>{row.course_name}</p>
                <p className={styles.courseMeta}>
                  {[row.class_name, row.subject_name, row.academic_year_name]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <dl className={styles.mobileGradeStats}>
                  <div className={styles.mobileGradeStat}>
                    <dt className={styles.mobileGradeLabel}>Tugas dinilai</dt>
                    <dd className={styles.mobileGradeValue}>
                      {formatNumber(row.graded_count)}
                    </dd>
                  </div>
                  <div className={styles.mobileGradeStat}>
                    <dt className={styles.mobileGradeLabel}>Rata-rata</dt>
                    <dd className={styles.mobileGradeValue}>
                      {row.average_percentage === null
                        ? "Belum dinilai"
                        : formatPercent(row.average_percentage) + "%"}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className={styles.emptyState}>
          <h3 className={styles.emptyStateTitle}>Belum ada course aktif</h3>
          <p className="mt-1 text-sm leading-6">
            Rekap nilai akan muncul setelah kelas, mata pelajaran, dan course tersedia.
          </p>
          <Link href="/academics" className={styles.emptyStateLink}>
            Buka Akademik <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      )}
    </section>
  );
}

function TaskQueue({
  role,
  tasks,
  pending,
  unavailable,
}: {
  role: "teacher" | "student";
  tasks?: DashboardTask[];
  pending: boolean;
  unavailable: boolean;
}) {
  const teacher = role === "teacher";
  const title = teacher ? "Antrean penilaian" : "Tugas berikutnya";
  const href = teacher ? "/assignments" : "/student/assignments";
  return (
    <section
      aria-labelledby="task-queue-title"
      className="min-w-0 overflow-hidden rounded-xl border border-border bg-card"
    >
      <header className="flex items-start justify-between gap-4 border-b border-border px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
            {teacher ? "Pekerjaan mengajar" : "Prioritas belajar"}
          </p>
          <h2 id="task-queue-title" className="mt-1 text-base font-semibold tracking-tight">
            {title}
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {teacher
              ? "Kiriman dari course yang kamu ampu."
              : "Tenggat dan status dari course yang kamu ikuti."}
          </p>
        </div>
        <Link
          href={href}
          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-semibold text-primary outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          Semua tugas <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </header>
      {pending && !tasks ? (
        <div className="space-y-3 p-4 sm:p-5" role="status" aria-label="Memuat antrean tugas">
          {[0, 1].map((item) => (
            <div
              key={item}
              aria-hidden="true"
              className="h-14 animate-pulse rounded-md bg-muted motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : null}
      {tasks?.length ? (
        <ul className="divide-y divide-border">
          {tasks.map((task) => (
            <TaskRow key={task.kind + "-" + task.id} task={task} teacher={teacher} />
          ))}
        </ul>
      ) : null}
      {!pending && !unavailable && !tasks?.length ? (
        <div className="px-4 py-8 sm:px-5">
          <h3 className="text-sm font-semibold">
            {teacher
              ? "Belum ada kiriman untuk dinilai"
              : "Tidak ada tugas yang perlu dikumpulkan sekarang"}
          </h3>
          <p className="mt-1 max-w-lg text-sm leading-6 text-muted-foreground">
            {teacher
              ? "Tugas yang memerlukan penilaian akan tercantum di sini."
              : "Kamu bisa membuka materi course untuk melanjutkan belajar."}
          </p>
          {!teacher ? (
            <Link
              href="/student/materials"
              className="mt-3 inline-flex min-h-9 items-center gap-1 rounded-md text-sm font-semibold text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              Buka materi <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function TaskRow({ task, teacher }: { task: DashboardTask; teacher: boolean }) {
  const status = teacher
    ? "Perlu dinilai"
    : task.status === "overdue"
      ? "Lewat tenggat"
      : "Belum dikumpulkan";
  const href = teacher ? "/assignments" : "/student/assignments";
  return (
    <li className="flex min-w-0 flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-6 items-center rounded-md border border-border bg-background px-2 text-[11px] font-semibold text-foreground">
            {status}
          </span>
          {task.attention_at ? (
            <span className="text-xs text-muted-foreground">
              {teacher ? "Kiriman terbaru " : "Tenggat "}
              {formatDateTime(task.attention_at)}
            </span>
          ) : null}
        </div>
        <p className="mt-2 break-words text-sm font-semibold text-foreground">{task.title}</p>
        <p className="mt-1 break-words text-xs leading-5 text-muted-foreground">
          {task.context}
          {teacher && task.count > 0 ? " · " + formatNumber(task.count) + " kiriman" : ""}
        </p>
      </div>
      <Link
        href={href}
        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 self-start rounded-md px-2 text-sm font-semibold text-primary outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/40 sm:self-center"
      >
        {teacher ? "Tinjau kiriman" : "Buka tugas"}
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </li>
  );
}

function ShortcutRail({ role }: { role: LearningDashboardRole }) {
  return (
    <aside
      aria-labelledby="shortcut-title"
      className="min-w-0 rounded-xl border border-border bg-card"
    >
      <header className="border-b border-border px-4 py-4 sm:px-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
          Langkah lain
        </p>
        <h2 id="shortcut-title" className="mt-1 text-base font-semibold tracking-tight">
          {role === "teacher" ? "Akses mengajar" : "Mulai belajar"}
        </h2>
      </header>
      <ul className="divide-y divide-border">
        {SHORTCUTS[role].map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className="group flex min-h-[68px] items-center gap-3 px-4 py-3 outline-none focus-visible:bg-secondary/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 sm:px-5"
              >
                <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                    {item.detail}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                />
              </Link>
            </li>
          );
        })}
      </ul>
      {role === "teacher" ? <TeacherCourseList /> : null}
    </aside>
  );
}

function TeacherCourseList() {
  const courses = useAllCourses();
  const visibleCourses = courses.data?.slice(0, 4) ?? [];

  return (
    <section
      aria-labelledby="teaching-courses-title"
      className="border-t border-border px-4 py-4 sm:px-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
            Course
          </p>
          <h3 id="teaching-courses-title" className="mt-1 text-sm font-semibold">
            Yang kamu ampu
          </h3>
        </div>
        <Link
          href="/materials"
          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-semibold text-primary outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          Materi <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
      {courses.isPending ? (
        <div className="mt-3 space-y-2" role="status" aria-label="Memuat course yang diampu">
          {[0, 1].map((item) => (
            <div
              key={item}
              aria-hidden="true"
              className="h-10 animate-pulse rounded-md bg-muted motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : null}
      {courses.isError ? (
        <div
          className="mt-3 rounded-lg border border-brand-coral-border bg-brand-coral-soft p-3 text-xs text-brand-coral-foreground"
          role="alert"
        >
          Course belum dapat dimuat.
          <Button
            className="mt-2"
            variant="outline"
            size="sm"
            onClick={() => void courses.refetch()}
          >
            Coba lagi
          </Button>
        </div>
      ) : null}
      {!courses.isPending && !courses.isError && visibleCourses.length ? (
        <ul className="mt-2 divide-y divide-border">
          {visibleCourses.map((course) => (
            <li key={course.id} className="py-2.5">
              <p className="break-words text-xs font-semibold text-foreground">{course.name}</p>
              <p className="mt-1 break-words text-[11px] leading-4 text-muted-foreground">
                {course.subject.name} · Kelas {course.class_group.name}
              </p>
            </li>
          ))}
          {courses.data && courses.data.length > visibleCourses.length ? (
            <li className="pt-2 text-[11px] text-muted-foreground">
              +{formatNumber(courses.data.length - visibleCourses.length)} course lainnya
            </li>
          ) : null}
        </ul>
      ) : null}
      {!courses.isPending && !courses.isError && !courses.data?.length ? (
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          Belum ada course yang ditugaskan.
        </p>
      ) : null}
    </section>
  );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function formatPercent(value: number) {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(value);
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
