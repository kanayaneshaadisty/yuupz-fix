"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  CalendarClock,
  ClipboardList,
  PencilLine,
  Search,
  Send,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { MATERIAL_ATTACHMENT_LIMITS } from "@/features/materials/constants/material-limits";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import {
  useAssignments,
  useSubmitAssignment,
} from "@/features/assignments/hooks/use-assignments";
import {
  AssignmentStatusBadge,
  formatWib,
} from "@/features/assignments/components/teacher-assignments-workspace";
import type {
  AssignmentRecord,
  AssignmentSubmission,
} from "@/features/assignments/types/assignment";
import { safeSubmissionAttachmentUrl } from "@/features/assignments/lib/submission-url";

const PAGE_SIZE = 20;
type Draft = { content: string; attachment_url: string; file: File | null };

export function StudentAssignmentsWorkspace() {
  const courses = useAllCourses();
  const [courseFilter, setCourseFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [activeId, setActiveId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [now, setNow] = useState(() => Date.now());
  const assignments = useAssignments({
    courseId: courseFilter === "all" ? undefined : courseFilter,
    search: searchQuery,
    page,
    per_page: PAGE_SIZE,
  });
  const submit = useSubmitAssignment();

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearchQuery(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const courseOptions = useMemo(
    () => courses.data?.map((course) => ({ value: course.id, label: course.name })) ?? [],
    [courses.data],
  );
  const totalPages = Math.max(1, assignments.data?.meta.total_pages ?? 1);

  async function collect(assignment: AssignmentRecord, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = drafts[assignment.id] ?? { content: "", attachment_url: "", file: null };
    try {
      await submit.mutateAsync({ id: assignment.id, input: draft });
      toast.success("Jawaban berhasil dikumpulkan.");
      setActiveId("");
      setDrafts((current) => {
        const updated = { ...current };
        delete updated[assignment.id];
        return updated;
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Tugas belum dapat dikumpulkan.");
    }
  }

  return (
    <div className="space-y-7">
      <WorkspacePageHeader
        eyebrow="Ruang belajar · Tugas"
        title="Tugas saya"
        description="Periksa instruksi dan tenggat, kumpulkan jawaban, lalu lihat nilai dan arahan guru."
      />

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.7fr)] sm:items-end sm:p-5">
          <label className="relative block sm:w-full">
            <span className="sr-only">Cari tugas</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
              placeholder="Cari judul atau instruksi"
              className="h-10 pl-9"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:w-full">
            <span>Course</span>
            <SelectField
              value={courseFilter}
              variant="filter"
              onValueChange={(value) => {
                setCourseFilter(value);
                setPage(1);
                setActiveId("");
              }}
              placeholder="Semua course"
              options={[{ value: "all", label: "Semua course" }, ...courseOptions]}
            />
          </label>
        </div>

        {assignments.isLoading ? <LoadingCards /> : null}
        {courses.isError ? (
          <InlineError
            label="Pilihan course belum dapat dimuat."
            onRetry={() => void courses.refetch()}
          />
        ) : null}
        {assignments.isError ? (
          <InlineError
            label="Daftar tugas belum dapat dimuat."
            onRetry={() => void assignments.refetch()}
          />
        ) : null}
        {!assignments.isLoading &&
        !assignments.isError &&
        assignments.data?.data.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <ClipboardList
              aria-hidden="true"
              className="mx-auto size-8 text-muted-foreground/60"
            />
            <h2 className="mt-3 text-sm font-semibold">Belum ada tugas</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tugas dari course yang kamu ikuti akan tampil di sini.
            </p>
          </div>
        ) : null}

        {assignments.data?.data.length ? (
          <div className="grid gap-3 p-4 sm:p-5">
            {assignments.data.data.map((assignment) => (
              <StudentAssignmentCard
                key={assignment.id}
                assignment={assignment}
                now={now}
                active={activeId === assignment.id}
                draft={
                  drafts[assignment.id] ?? {
                    content:
                      assignment.submission?.status === "returned"
                        ? assignment.submission.content
                        : "",
                    attachment_url:
                      assignment.submission?.status === "returned"
                        ? assignment.submission.attachment_url
                        : "",
                    file: null,
                  }
                }
                pending={submit.isPending && submit.variables?.id === assignment.id}
                submitError={
                  submit.isError && submit.variables?.id === assignment.id
                    ? submit.error?.message
                    : undefined
                }
                onOpen={() => {
                  submit.reset();
                  setActiveId(assignment.id);
                }}
                onClose={() => setActiveId("")}
                onDraftChange={(draft) =>
                  setDrafts((current) => ({ ...current, [assignment.id]: draft }))
                }
                onSubmit={(event) => void collect(assignment, event)}
              />
            ))}
          </div>
        ) : null}

        {assignments.data && totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-5">
            <p className="text-xs text-muted-foreground">
              Halaman {page} dari {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage((value) => Math.max(1, value - 1));
                  setActiveId("");
                }}
                disabled={page <= 1}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage((value) => Math.min(totalPages, value + 1));
                  setActiveId("");
                }}
                disabled={page >= totalPages}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function StudentAssignmentCard({
  assignment,
  now,
  active,
  draft,
  pending,
  submitError,
  onOpen,
  onClose,
  onDraftChange,
  onSubmit,
}: {
  assignment: AssignmentRecord;
  now: number;
  active: boolean;
  draft: Draft;
  pending: boolean;
  submitError?: string;
  onOpen: () => void;
  onClose: () => void;
  onDraftChange: (draft: Draft) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const submission = assignment.submission;
  const deadlinePassed = new Date(assignment.due_at).getTime() <= now;
  const closed = assignment.status !== "published";
  const overdue = !submission && deadlinePassed;
  const canSubmit =
    !deadlinePassed && !closed && (!submission || submission.status === "returned");
  const attachment = safeSubmissionAttachmentUrl(submission?.attachment_url ?? "");
  const statusText = submission
    ? submission.status === "graded"
      ? "Sudah dinilai"
      : submission.status === "returned"
        ? "Perlu direvisi"
        : "Menunggu penilaian"
    : overdue
      ? "Terlambat"
      : closed
        ? "Ditutup"
        : "Belum dikumpulkan";

  return (
    <article className="rounded-xl border border-border bg-background p-4 transition-[border-color,box-shadow] hover:border-primary/35 hover:shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <AssignmentStatusBadge status={assignment.status} />
            <span
              className={
                submission?.status === "graded"
                  ? "rounded-full bg-brand-success-soft px-2.5 py-1 text-[11px] font-semibold text-brand-success-foreground"
                  : "rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground"
              }
            >
              {statusText}
            </span>
          </div>
          <h2 className="mt-3 text-base font-semibold tracking-tight text-foreground">
            {assignment.title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{assignment.course_name}</p>
        </div>
        <div className="shrink-0 sm:text-right">
          <p className="text-sm font-semibold">{formatScore(assignment.max_score)} poin</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground sm:justify-end">
            <CalendarClock aria-hidden="true" className="size-3.5" />{" "}
            {formatWib(assignment.due_at)}
          </p>
        </div>
      </div>

      <div className="mt-4 border-t border-border pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Instruksi
        </h3>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">
          {assignment.instructions}
        </p>
      </div>

      {submission ? (
        <SubmissionResult
          submission={submission}
          attachment={attachment}
          maxScore={assignment.max_score}
          rubric={assignment.rubric ?? []}
        />
      ) : null}

      {active && canSubmit ? (
        <form className="mt-4 space-y-3 border-t border-border pt-4" onSubmit={onSubmit}>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>{submission ? "Jawaban revisi" : "Jawaban"}</span>
            <Textarea
              value={draft.content}
              onChange={(event) =>
                onDraftChange({ ...draft, content: event.currentTarget.value })
              }
              placeholder="Tulis jawaban berdasarkan instruksi tugas…"
              maxLength={30_000}
              rows={6}
              className="resize-y leading-6"
            />
            <span className="block text-right text-xs font-normal text-muted-foreground">
              {draft.content.length.toLocaleString("id-ID")} / 30.000 karakter
            </span>
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>
              Tautan lampiran{" "}
              <span className="font-normal text-muted-foreground">(opsional)</span>
            </span>
            <Input
              type="url"
              value={draft.attachment_url}
              onChange={(event) =>
                onDraftChange({ ...draft, attachment_url: event.currentTarget.value })
              }
              maxLength={1_000}
              placeholder="https://drive.google.com/..."
            />
            <span className="block text-xs font-normal leading-5 text-muted-foreground">
              Gunakan tautan HTTP atau HTTPS jika lampiran disimpan di layanan sekolah.
            </span>
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>
              File jawaban <span className="font-normal text-muted-foreground">(opsional)</span>
            </span>
            <Input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,.docx"
              aria-describedby={`submission-file-help-${assignment.id}`}
              onChange={(event) =>
                onDraftChange({ ...draft, file: event.currentTarget.files?.[0] ?? null })
              }
            />
            <span
              id={`submission-file-help-${assignment.id}`}
              className="block text-xs font-normal leading-5 text-muted-foreground"
            >
              JPG, PNG, PDF, atau DOCX. Maksimal 8 MiB. File pengganti menggantikan file
              sebelumnya.
            </span>
            {draft.file ? (
              <span className="block break-all text-xs font-normal text-muted-foreground">
                Dipilih: {draft.file.name} ({formatFileSize(draft.file.size)})
              </span>
            ) : submission?.file_attachment ? (
              <span className="block text-xs font-normal text-muted-foreground">
                File sebelumnya dipertahankan jika kamu tidak memilih file pengganti.
              </span>
            ) : null}
            {draft.file && draft.file.size > MATERIAL_ATTACHMENT_LIMITS.bytesPerFile ? (
              <span className="block text-xs font-normal text-destructive" role="alert">
                Ukuran file melebihi batas 8 MiB.
              </span>
            ) : null}
          </label>
          {submitError ? (
            <p
              className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {submitError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              disabled={
                pending ||
                (!draft.content.trim() && !draft.attachment_url.trim() && !draft.file) ||
                Boolean(draft.file && draft.file.size > MATERIAL_ATTACHMENT_LIMITS.bytesPerFile)
              }
            >
              <Send aria-hidden="true" />{" "}
              {pending ? "Mengumpulkan…" : submission ? "Kirim revisi" : "Kumpulkan tugas"}
            </Button>
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
              Tutup
            </Button>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            Draft jawaban tersimpan selama halaman ini terbuka. Pastikan sudah siap sebelum
            mengumpulkan.
          </p>
        </form>
      ) : !submission && canSubmit ? (
        <Button className="mt-4" onClick={onOpen}>
          <ClipboardList aria-hidden="true" /> Tulis jawaban
        </Button>
      ) : submission?.status === "returned" && !deadlinePassed && !closed ? (
        <Button className="mt-4" onClick={onOpen}>
          <PencilLine aria-hidden="true" /> Perbaiki dan kumpulkan ulang
        </Button>
      ) : submission?.status === "returned" ? (
        <p
          className="mt-4 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground"
          role="status"
        >
          Tenggat sudah terlewati. Hubungi guru untuk arahan selanjutnya.
        </p>
      ) : null}
    </article>
  );
}

function SubmissionResult({
  submission,
  attachment,
  maxScore,
  rubric,
}: {
  submission: AssignmentSubmission;
  attachment?: string;
  maxScore: number;
  rubric: NonNullable<AssignmentRecord["rubric"]>;
}) {
  return (
    <div className="mt-4 space-y-3 border-t border-border pt-4">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Jawaban terkumpul
        </h3>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">
          {submission.content ||
            (submission.file_attachment
              ? "File dikumpulkan tanpa jawaban tertulis."
              : "Tautan dikumpulkan tanpa jawaban tertulis.")}
        </p>
      </div>
      {submission.attachment_url ? (
        attachment ? (
          <a
            href={attachment}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Buka tautan lampiran <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </a>
        ) : (
          <p className="text-xs text-muted-foreground">Tautan lampiran tidak valid.</p>
        )
      ) : null}
      {submission.file_attachment ? (
        <a
          href={submission.file_attachment.download_url}
          download
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          Unduh file: <span className="break-all">{submission.file_attachment.file_name}</span>
          <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" />
        </a>
      ) : null}
      {submission.score !== null ? (
        <p className="text-sm">
          <span className="font-semibold">Nilai:</span> {formatScore(submission.score)} /{" "}
          {formatScore(maxScore)}
        </p>
      ) : null}
      {rubric.length && submission.rubric_scores?.length ? (
        <section className="rounded-lg border border-border bg-card p-3">
          <h4 className="text-sm font-semibold">Rincian rubrik</h4>
          <ul className="mt-3 space-y-3">
            {rubric.map((criterion) => {
              const scored = submission.rubric_scores?.find(
                (item) => item.criterion_id === criterion.id,
              );
              if (!scored) return null;
              return (
                <li
                  key={criterion.id}
                  className="border-t border-border pt-3 first:border-0 first:pt-0"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <strong className="text-sm">{criterion.title}</strong>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {formatScore(scored.score)} / {formatScore(criterion.max_score)} poin
                    </span>
                  </div>
                  {criterion.description ? (
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {criterion.description}
                    </p>
                  ) : null}
                  {scored.feedback ? (
                    <p className="mt-1 text-sm leading-5">{scored.feedback}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {submission.feedback ? (
        <p className="rounded-lg border border-border bg-card px-3 py-2.5 text-sm leading-6">
          <span className="font-semibold">Umpan balik guru:</span> {submission.feedback}
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Dikirim {formatWib(submission.submitted_at)}
      </p>
    </div>
  );
}

function formatScore(value: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value);
}

function formatFileSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KiB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

function InlineError({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div className="m-4 flex flex-col gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-destructive" role="alert">
        {label}
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  );
}

function LoadingCards() {
  return (
    <div className="space-y-3 p-4 sm:p-5" aria-label="Memuat tugas" aria-busy="true">
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-40 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
