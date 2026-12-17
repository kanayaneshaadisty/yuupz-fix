"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Inbox, Search, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  useGradeSubmission,
  useReturnSubmission,
  useSubmissions,
} from "@/features/assignments/hooks/use-assignments";
import type {
  AssignmentReviewContext,
  AssignmentSubmission,
  RubricScore,
} from "@/features/assignments/types/assignment";
import { formatWib } from "@/features/assignments/components/teacher-assignments-workspace";
import { safeSubmissionAttachmentUrl } from "@/features/assignments/lib/submission-url";

const PAGE_SIZE = 20;

export function AssignmentReviewPanel({
  assignment,
  onClose,
  focusSubmissionId,
}: {
  assignment: AssignmentReviewContext;
  onClose: () => void;
  focusSubmissionId?: string;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [targetSubmissionId, setTargetSubmissionId] = useState(focusSubmissionId);
  const query = useSubmissions(assignment.id, {
    search: search.trim(),
    ...(targetSubmissionId ? { submission_id: targetSubmissionId } : {}),
    page,
    per_page: PAGE_SIZE,
  });
  const grade = useGradeSubmission(assignment.id);
  const returnSubmission = useReturnSubmission(assignment.id);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const canReturn =
    assignment.status === "published" && new Date(assignment.due_at).getTime() > now;
  const totalPages = Math.max(1, query.data?.meta.total_pages ?? 1);

  async function saveGrade(
    submission: AssignmentSubmission,
    score: number,
    feedback: string,
    rubricScores: RubricScore[],
  ) {
    try {
      await grade.mutateAsync({
        id: submission.id,
        input: {
          score,
          feedback,
          ...(rubricScores.length ? { rubric_scores: rubricScores } : {}),
        },
      });
      await queryClient.invalidateQueries({
        queryKey: ["analytics", "grade-report", assignment.course_id],
      });
      toast.success("Nilai dan umpan balik berhasil disimpan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Nilai belum dapat disimpan.");
    }
  }

  async function requestRevision(submission: AssignmentSubmission, feedback: string) {
    if (!feedback.trim()) {
      toast.error("Isi arahan revisi sebelum mengembalikan tugas.");
      return;
    }
    try {
      await returnSubmission.mutateAsync({ id: submission.id, input: { feedback } });
      await queryClient.invalidateQueries({
        queryKey: ["analytics", "grade-report", assignment.course_id],
      });
      toast.success("Tugas dikembalikan kepada siswa untuk direvisi.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Tugas belum dapat dikembalikan.");
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            Pengumpulan tugas
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">{assignment.title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {assignment.course_name} · Batas {formatWib(assignment.due_at)}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          aria-label="Tutup daftar pengumpulan"
        >
          <X aria-hidden="true" /> Tutup
        </Button>
      </div>

      <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-5">
        <label className="relative block">
          <span className="sr-only">Cari siswa</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              setTargetSubmissionId(undefined);
              setPage(1);
            }}
            placeholder="Cari nama atau identitas siswa"
            className="pl-9"
          />
        </label>
        <p className="self-center text-xs text-muted-foreground">
          {query.data?.meta.total ?? "—"} pengumpulan
        </p>
      </div>

      {targetSubmissionId ? (
        <div className="flex flex-col gap-2 border-b border-border bg-primary/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-sm text-foreground">
            Menampilkan kiriman yang dipilih dari buku nilai.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setTargetSubmissionId(undefined);
              setSearch("");
              setPage(1);
            }}
          >
            Lihat semua pengumpulan
          </Button>
        </div>
      ) : null}

      {query.isLoading ? (
        <div className="space-y-3 p-4 sm:p-5" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-36 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : null}
      {query.isError ? (
        <div className="m-4 flex flex-col gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-destructive" role="alert">
            Pengumpulan belum dapat dimuat.
          </p>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}
      {!query.isLoading && !query.isError && query.data?.data.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <Inbox aria-hidden="true" className="mx-auto size-8 text-muted-foreground/60" />
          <h3 className="mt-3 text-sm font-semibold">
            {targetSubmissionId
              ? "Pengumpulan ini tidak tersedia"
              : search
                ? "Siswa tidak ditemukan"
                : "Belum ada pengumpulan"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {targetSubmissionId
              ? "Data kiriman mungkin sudah berubah. Muat ulang buku nilai sebelum mencoba lagi."
              : search
                ? "Coba kata kunci lain."
                : "Jawaban siswa akan muncul di sini setelah dikumpulkan."}
          </p>
        </div>
      ) : null}
      {query.data?.data.length ? (
        <div className="grid gap-3 p-4 sm:p-5">
          {query.data.data.map((submission) => (
            <SubmissionReviewCard
              key={`${submission.id}-${submission.submitted_at}-${submission.status}-${submission.score ?? "none"}-${submission.feedback}`}
              submission={submission}
              maxScore={assignment.max_score}
              rubric={assignment.rubric ?? []}
              canReturn={canReturn}
              pending={grade.isPending || returnSubmission.isPending}
              onGrade={(score, feedback, rubricScores) =>
                void saveGrade(submission, score, feedback, rubricScores)
              }
              onReturn={(feedback) => void requestRevision(submission, feedback)}
            />
          ))}
        </div>
      ) : null}
      {query.data && totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-5">
          <p className="text-xs text-muted-foreground">
            Halaman {page} dari {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={page <= 1}
            >
              Sebelumnya
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              disabled={page >= totalPages}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function SubmissionReviewCard({
  submission,
  maxScore,
  rubric,
  canReturn,
  pending,
  onGrade,
  onReturn,
}: {
  submission: AssignmentSubmission;
  maxScore: number;
  rubric: NonNullable<AssignmentReviewContext["rubric"]>;
  canReturn: boolean;
  pending: boolean;
  onGrade: (score: number, feedback: string, rubricScores: RubricScore[]) => void;
  onReturn: (feedback: string) => void;
}) {
  const [score, setScore] = useState(String(submission.score ?? ""));
  const [feedback, setFeedback] = useState(submission.feedback);
  const [rubricScores, setRubricScores] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      rubric.map((criterion) => [
        criterion.id,
        String(
          submission.rubric_scores?.find((item) => item.criterion_id === criterion.id)?.score ??
            "",
        ),
      ]),
    ),
  );
  const [rubricFeedback, setRubricFeedback] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      rubric.map((criterion) => [
        criterion.id,
        submission.rubric_scores?.find((item) => item.criterion_id === criterion.id)
          ?.feedback ?? "",
      ]),
    ),
  );
  const attachment = safeSubmissionAttachmentUrl(submission.attachment_url);
  const status =
    submission.status === "graded"
      ? "Sudah dinilai"
      : submission.status === "returned"
        ? "Menunggu revisi siswa"
        : "Menunggu penilaian";
  const rubricTotal = rubric.reduce(
    (total, criterion) => total + (Number(rubricScores[criterion.id]) || 0),
    0,
  );
  const rubricComplete = rubric.every((criterion) => {
    const value = rubricScores[criterion.id];
    const numericValue = Number(value);
    return (
      value !== undefined &&
      value !== "" &&
      Number.isFinite(numericValue) &&
      numericValue >= 0 &&
      numericValue <= criterion.max_score
    );
  });

  function grade(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rubric.length && !rubricComplete) {
      toast.error("Isi nilai setiap kriteria di dalam batas poinnya.");
      return;
    }
    const numericScore = rubric.length ? rubricTotal : Number(score);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > maxScore) {
      toast.error(`Nilai harus berada di antara 0 dan ${maxScore}.`);
      return;
    }
    onGrade(
      numericScore,
      feedback,
      rubric.map((criterion) => ({
        criterion_id: criterion.id,
        score: Number(rubricScores[criterion.id]),
        feedback: rubricFeedback[criterion.id] ?? "",
      })),
    );
  }

  return (
    <article className="rounded-xl border border-border bg-background p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">
            {submission.student_name || "Siswa"}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {submission.identifier || "Identitas tidak tersedia"} · {status} · Dikirim{" "}
            {formatWib(submission.submitted_at)}
          </p>
        </div>
        {submission.score !== null ? (
          <span className="rounded-lg bg-secondary px-3 py-1.5 text-sm font-semibold text-secondary-foreground">
            {submission.score} / {maxScore}
          </span>
        ) : null}
      </div>
      <div className="mt-4 rounded-lg bg-muted/45 p-3.5">
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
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
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Buka tautan lampiran <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </a>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground" role="status">
            Tautan lampiran tidak dapat dibuka karena alamatnya tidak valid.
          </p>
        )
      ) : null}
      {submission.file_attachment ? (
        <a
          href={submission.file_attachment.download_url}
          download
          className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          Unduh file: <span className="break-all">{submission.file_attachment.file_name}</span>
          <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" />
        </a>
      ) : null}
      {submission.feedback && submission.status !== "submitted" ? (
        <p className="mt-3 rounded-lg border border-border px-3 py-2 text-sm leading-6">
          <span className="font-semibold">Umpan balik:</span> {submission.feedback}
        </p>
      ) : null}
      {submission.status === "returned" ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Menunggu siswa mengirim versi revisi. Kamu dapat menilai setelah jawaban baru masuk.
        </p>
      ) : (
        <form onSubmit={grade} className="mt-4 grid gap-3 border-t border-border pt-4">
          {rubric.length ? (
            <fieldset className="space-y-3">
              <legend className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Nilai per kriteria
              </legend>
              {rubric.map((criterion) => (
                <div
                  key={criterion.id}
                  className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_120px_minmax(0,1fr)] sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">{criterion.title}</p>
                    {criterion.description ? (
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {criterion.description}
                      </p>
                    ) : null}
                  </div>
                  <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
                    <span>Nilai · maks. {criterion.max_score}</span>
                    <Input
                      type="number"
                      min="0"
                      max={criterion.max_score}
                      step="any"
                      value={rubricScores[criterion.id] ?? ""}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setRubricScores((current) => ({
                          ...current,
                          [criterion.id]: value,
                        }));
                      }}
                      required
                      aria-label={`Nilai ${criterion.title}`}
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
                    <span>Catatan · opsional</span>
                    <Input
                      value={rubricFeedback[criterion.id] ?? ""}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setRubricFeedback((current) => ({
                          ...current,
                          [criterion.id]: value,
                        }));
                      }}
                      maxLength={1_000}
                      aria-label={`Umpan balik ${criterion.title}`}
                      placeholder="Catatan kriteria…"
                    />
                  </label>
                </div>
              ))}
              <p className="text-sm font-semibold text-foreground" aria-live="polite">
                Nilai akhir otomatis: {rubricTotal} / {maxScore}
              </p>
            </fieldset>
          ) : (
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:max-w-40">
              <span>Nilai · maksimal {maxScore}</span>
              <Input
                type="number"
                min="0"
                max={maxScore}
                step="any"
                value={score}
                onChange={(event) => setScore(event.currentTarget.value)}
                required
                aria-label={`Nilai untuk ${submission.student_name}`}
              />
            </label>
          )}
          <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
            <span>Umpan balik</span>
            <Textarea
              value={feedback}
              onChange={(event) => setFeedback(event.currentTarget.value)}
              rows={2}
              maxLength={10_000}
              placeholder="Berikan komentar yang membantu siswa memahami hasilnya."
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={pending || (rubric.length > 0 && !rubricComplete)}
            >
              {submission.status === "graded" ? "Simpan nilai baru" : "Simpan nilai"}
            </Button>
            {submission.status === "submitted" && canReturn ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending || !feedback.trim()}
                onClick={() => onReturn(feedback)}
              >
                Minta revisi
              </Button>
            ) : null}
            {submission.status === "submitted" && !canReturn ? (
              <p className="self-center text-xs text-muted-foreground">
                Batas revisi sudah ditutup; pengumpulan tetap dapat dinilai.
              </p>
            ) : null}
          </div>
        </form>
      )}
    </article>
  );
}
