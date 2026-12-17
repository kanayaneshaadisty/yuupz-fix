"use client";

import { useState } from "react";
import { BookOpenText, ClipboardList, FileQuestion, type LucideIcon } from "lucide-react";

import { SelectField } from "@/components/ui/select-field";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import { useCourseLearning } from "@/features/analytics/hooks/use-analytics";
import type { CourseLearningSummary } from "@/features/analytics/types/analytics";

export function CourseLearningInsightsWorkspace() {
  const courses = useAllCourses();
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const courseId = courses.data?.some((course) => course.id === selectedCourseId)
    ? selectedCourseId
    : (courses.data?.[0]?.id ?? "");
  const selected = courses.data?.find((course) => course.id === courseId);
  const insights = useCourseLearning(courseId);

  return (
    <div className="space-y-7">
      <WorkspacePageHeader
        eyebrow="Ruang mengajar · Ringkasan course"
        title="Progres belajar"
        description="Lihat penyelesaian materi, pengumpulan tugas, dan aktivitas kuis latihan dalam satu course. Ringkasan ini menampilkan data gabungan kelas."
      />

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:max-w-md">
          <label htmlFor="learning-insights-course" className="text-sm font-medium">
            Course
          </label>
          <SelectField
            id="learning-insights-course"
            value={courseId}
            onValueChange={setSelectedCourseId}
            ariaLabel="Course"
            placeholder="Pilih course"
            disabled={courses.isPending || !courses.data?.length}
            options={
              courses.data?.map((course) => ({ value: course.id, label: course.name })) ?? []
            }
          />
        </div>

        {courses.isError ? (
          <p
            className="mt-4 rounded-xl border border-brand-coral-border bg-brand-coral-soft p-3 text-sm text-brand-coral-foreground"
            role="alert"
          >
            {courses.error.message}
          </p>
        ) : null}
        {!courses.isPending && !courses.isError && !courses.data?.length ? (
          <div className="mt-5 rounded-xl bg-muted/45 px-4 py-8 text-center">
            <p className="text-sm font-semibold">Belum ada course yang ditugaskan</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Ringkasan akan muncul setelah kamu menjadi pengajar course.
            </p>
          </div>
        ) : null}
        {insights.isPending && courseId ? <InsightsLoading /> : null}
        {insights.isError ? (
          <p
            className="mt-4 rounded-xl border border-brand-coral-border bg-brand-coral-soft p-3 text-sm text-brand-coral-foreground"
            role="alert"
          >
            {insights.error.message}
          </p>
        ) : null}
        {insights.data ? (
          <div className="mt-5 space-y-4" aria-live="polite">
            <div className="flex flex-wrap items-end justify-between gap-2 border-t border-border pt-4">
              <div>
                <h2 className="text-base font-semibold tracking-tight">
                  {insights.data.course_name}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatNumber(insights.data.enrolled_students)} siswa terdaftar
                </p>
              </div>
              {selected ? (
                <p className="text-xs text-muted-foreground">
                  {selected.subject.name} · Kelas {selected.class_group.name}
                </p>
              ) : null}
            </div>

            <div className="grid gap-3 lg:grid-cols-3">
              <LearningMetric
                icon={BookOpenText}
                label="Materi selesai"
                rate={insights.data.material_completion_rate}
                detail={`${formatNumber(insights.data.material_completions)} dari ${formatNumber(insights.data.enrolled_students * insights.data.published_materials)} peluang belajar`}
                supporting={`${formatNumber(insights.data.published_materials)} materi dipublikasikan`}
              />
              <LearningMetric
                icon={ClipboardList}
                label="Tugas dikumpulkan"
                rate={insights.data.assignment_submission_rate}
                detail={`${formatNumber(insights.data.assignment_submissions)} dari ${formatNumber(insights.data.enrolled_students * insights.data.published_assignments)} peluang pengumpulan`}
                supporting={`${formatNumber(insights.data.graded_submissions)} sudah dinilai · ${formatNumber(insights.data.published_assignments)} tugas aktif`}
              />
              <QuizMetric summary={insights.data} />
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              Persentase materi dan tugas membandingkan aktivitas siswa terdaftar dengan seluruh
              materi atau tugas yang dipublikasikan. Satu baris per siswa tidak ditampilkan.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function LearningMetric({
  icon: Icon,
  label,
  rate,
  detail,
  supporting,
}: {
  icon: LucideIcon;
  label: string;
  rate: number;
  detail: string;
  supporting: string;
}) {
  const percent = Math.max(0, Math.min(100, rate));
  return (
    <article className="rounded-xl border border-border bg-background p-4">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary">
          <Icon aria-hidden="true" className="size-4" />
        </span>
        <h3 className="text-sm font-semibold">{label}</h3>
      </div>
      <p className="mt-5 text-3xl font-semibold tracking-tight tabular-nums">
        {formatPercent(rate)}%
      </p>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span
          className="block h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">{detail}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{supporting}</p>
    </article>
  );
}

function QuizMetric({ summary }: { summary: CourseLearningSummary }) {
  return (
    <article className="rounded-xl border border-border bg-background p-4">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary">
          <FileQuestion aria-hidden="true" className="size-4" />
        </span>
        <h3 className="text-sm font-semibold">Kuis latihan</h3>
      </div>
      <p className="mt-5 text-3xl font-semibold tracking-tight tabular-nums">
        {formatPercent(summary.quiz_average_percent)}%
      </p>
      <p className="mt-1 text-xs font-medium text-muted-foreground">
        Rata-rata nilai percobaan selesai
      </p>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        {formatNumber(summary.quiz_attempts)} percobaan selesai ·{" "}
        {formatNumber(summary.published_quizzes)} kuis dipublikasikan
      </p>
    </article>
  );
}

function InsightsLoading() {
  return (
    <div
      className="mt-5 grid gap-3 lg:grid-cols-3"
      role="status"
      aria-label="Memuat ringkasan progres belajar"
    >
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-52 animate-pulse rounded-xl bg-muted/60" />
      ))}
    </div>
  );
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID").format(value);
}

function formatPercent(value: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(value);
}
