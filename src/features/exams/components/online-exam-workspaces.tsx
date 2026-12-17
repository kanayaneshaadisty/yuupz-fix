"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Clock3, FileQuestion, Plus, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/date-picker-field";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { TimePickerField } from "@/components/ui/time-picker-field";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import {
  onlineExamKeys,
  useOnlineExam,
  useOnlineExamAttempt,
  useOnlineExamAttempts,
  useOnlineExams,
  usePublishOnlineExam,
  usePublishOnlineExamResults,
  useSaveOnlineExam,
  useStartOnlineExam,
  useSubmitOnlineExamAttempt,
} from "@/features/exams/hooks/use-exams";
import { examWriteSchema } from "@/features/exams/schemas/exam-schemas";
import type { ExamWriteInput } from "@/features/exams/schemas/exam-schemas";
import type {
  OnlineExam,
  OnlineExamAttempt,
  OnlineExamAttemptRow,
  OnlineExamAttemptStatus,
} from "@/features/exams/types/exam";
import type { PracticeQuestion } from "@/features/practice/types/practice";
import { useQueryClient } from "@tanstack/react-query";

const EXAM_PAGE_SIZE = 20;
const examAnswerListeners = new Map<string, Set<() => void>>();
type ExamQuestionInput = ExamWriteInput["questions"][number];
type ExamFormState = Omit<ExamWriteInput, "open_at" | "close_at"> & {
  open_at: string;
  close_at: string;
};

export function TeacherOnlineExamWorkspace() {
  const courses = useAllCourses();
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<{ open: boolean; id?: string }>({ open: false });
  const [activeExam, setActiveExam] = useState<OnlineExam | null>(null);
  const exams = useOnlineExams({ page, per_page: EXAM_PAGE_SIZE });
  const publish = usePublishOnlineExam();
  const publishResults = usePublishOnlineExamResults();
  const courseOptions = (courses.data ?? []).map((course) => ({
    value: course.id,
    label: `${course.class_group.name} · ${course.subject.name} · ${course.name}`,
  }));
  const pageCount = Math.max(1, exams.data?.meta.total_pages ?? 1);
  const rows = exams.data?.data ?? [];

  async function publishExam(exam: OnlineExam) {
    try {
      await publish.mutateAsync(exam.id);
      toast.success(`Ujian “${exam.title}” dibuka untuk course.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Ujian belum dapat dipublikasikan.");
    }
  }

  async function openResults(exam: OnlineExam) {
    try {
      await publishResults.mutateAsync(exam.id);
      toast.success("Hasil ujian tersedia untuk siswa dan rekap nilai.");
      setActiveExam({ ...exam, results_published_at: new Date().toISOString() });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Hasil belum dapat dibuka.");
    }
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Ruang mengajar · Penilaian"
        title="Ujian online"
        description="Susun penilaian terjadwal untuk course yang kamu ampu. Setiap siswa mendapat satu percobaan; hasil dibuka setelah jadwal berakhir."
        actions={
          <Button
            className="w-full sm:w-auto"
            onClick={() => setEditor({ open: true })}
            disabled={!courseOptions.length}
          >
            <Plus aria-hidden="true" /> Buat ujian
          </Button>
        }
      />

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Daftar ujian</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {exams.data?.meta.total ?? 0} ujian · kuis latihan tetap berada di menu Kuis
              latihan
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => void exams.refetch()}
            disabled={exams.isFetching}
          >
            <RefreshCw aria-hidden="true" className="motion-reduce:animate-none" /> Perbarui
          </Button>
        </header>

        {exams.isLoading ? (
          <div className="space-y-3 p-4" role="status" aria-label="Memuat ujian">
            <div className="h-24 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
            <div className="h-24 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
          </div>
        ) : null}
        {exams.isError ? (
          <div className="p-6 text-center" role="alert">
            <p className="text-sm text-destructive">Daftar ujian belum dapat dimuat.</p>
            <Button className="mt-3" variant="outline" onClick={() => void exams.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : null}
        {!exams.isLoading && !exams.isError && rows.length === 0 ? (
          <div className="p-8 text-center sm:p-12">
            <FileQuestion
              aria-hidden="true"
              className="mx-auto size-8 text-muted-foreground/60"
            />
            <h3 className="mt-3 text-sm font-semibold">Belum ada ujian online</h3>
            <p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-muted-foreground">
              Buat draft, atur jadwal, lalu buka ujian untuk siswa di course yang ditugaskan.
            </p>
          </div>
        ) : null}
        {rows.length > 0 ? (
          <ul className="space-y-3 p-4 sm:p-5">
            {rows.map((exam) => (
              <li key={exam.id}>
                <article className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={
                          exam.status === "published"
                            ? "rounded-full bg-secondary px-2.5 py-1 font-semibold text-secondary-foreground"
                            : "rounded-full bg-muted px-2.5 py-1 font-semibold text-muted-foreground"
                        }
                      >
                        {exam.status === "published" ? "Terbit" : "Draft"}
                      </span>
                      {exam.results_published_at ? (
                        <span className="rounded-full border border-border px-2.5 py-1 font-medium text-foreground">
                          Hasil dibuka
                        </span>
                      ) : null}
                      <span className="text-muted-foreground">{exam.course_name}</span>
                    </div>
                    <h3 className="mt-2 break-words text-base font-semibold text-foreground">
                      {exam.title}
                    </h3>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {exam.question_count} soal · Maks. {exam.max_score} poin
                      </span>
                      <span>
                        {formatDateTime(exam.open_at)}–{formatDateTime(exam.close_at)}
                      </span>
                      <span>{exam.duration_minutes} menit · 1 percobaan</span>
                      {exam.status === "published" ? (
                        <span>{exam.attempt_count ?? 0} percobaan</span>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {exam.status === "draft" ? (
                      <>
                        <Button
                          variant="outline"
                          onClick={() => setEditor({ open: true, id: exam.id })}
                        >
                          Edit draft
                        </Button>
                        <Button
                          onClick={() => void publishExam(exam)}
                          disabled={publish.isPending}
                        >
                          {publish.isPending ? "Membuka…" : "Buka untuk course"}
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant={activeExam?.id === exam.id ? "secondary" : "outline"}
                        onClick={() => setActiveExam(activeExam?.id === exam.id ? null : exam)}
                      >
                        {activeExam?.id === exam.id ? "Tutup peserta" : "Lihat percobaan"}
                      </Button>
                    )}
                  </div>
                </article>
              </li>
            ))}
          </ul>
        ) : null}
        {pageCount > 1 ? (
          <footer className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
            <span className="text-xs text-muted-foreground">
              Halaman {page} dari {pageCount}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pageCount}
                onClick={() => setPage((value) => value + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </footer>
        ) : null}
      </section>

      {activeExam ? (
        <TeacherAttemptsPanel
          exam={activeExam}
          onPublishResults={() => void openResults(activeExam)}
          publishing={publishResults.isPending}
        />
      ) : null}

      {editor.open ? (
        <OnlineExamEditorDialog
          key={editor.id ?? "new"}
          open
          examId={editor.id}
          courses={courseOptions}
          onOpenChange={(open) => setEditor({ open, id: open ? editor.id : undefined })}
        />
      ) : null}
    </div>
  );
}

function TeacherAttemptsPanel({
  exam,
  onPublishResults,
  publishing,
}: {
  exam: OnlineExam;
  onPublishResults: () => void;
  publishing: boolean;
}) {
  const attempts = useOnlineExamAttempts(exam.id);
  const now = useClock();
  const canRelease = now >= Date.parse(exam.close_at);
  return (
    <section
      className="overflow-hidden rounded-2xl border border-border bg-card"
      aria-labelledby="exam-attempts-heading"
    >
      <header className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
            {exam.course_name}
          </p>
          <h2 id="exam-attempts-heading" className="mt-1 text-base font-semibold">
            Percobaan · {exam.title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Nilai terlihat oleh siswa setelah hasil dibuka.
          </p>
        </div>
        {exam.results_published_at ? (
          <span className="rounded-full bg-secondary px-3 py-2 text-xs font-semibold text-secondary-foreground">
            Hasil sudah dibuka
          </span>
        ) : (
          <Button onClick={onPublishResults} disabled={!canRelease || publishing}>
            {publishing ? "Membuka hasil…" : "Buka hasil untuk siswa"}
          </Button>
        )}
      </header>
      {!canRelease && !exam.results_published_at ? (
        <p className="px-4 pt-4 text-xs text-muted-foreground sm:px-5">
          Hasil dapat dibuka setelah jadwal tutup pada {formatDateTime(exam.close_at)}.
        </p>
      ) : null}
      {attempts.isLoading ? (
        <p className="p-5 text-sm text-muted-foreground" role="status">
          Memuat percobaan…
        </p>
      ) : null}
      {attempts.isError ? (
        <div className="p-5 text-sm text-destructive" role="alert">
          Percobaan belum dapat dimuat.
          <Button
            className="ml-3"
            size="sm"
            variant="outline"
            onClick={() => void attempts.refetch()}
          >
            Coba lagi
          </Button>
        </div>
      ) : null}
      {!attempts.isLoading && !attempts.isError && attempts.data?.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">
          Belum ada siswa yang memulai ujian ini.
        </p>
      ) : null}
      {attempts.data?.length ? (
        <ul className="divide-y divide-border">
          {attempts.data.map((attempt) => (
            <TeacherAttemptItem key={attempt.id} attempt={attempt} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function TeacherAttemptItem({ attempt }: { attempt: OnlineExamAttemptRow }) {
  return (
    <li className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <p className="break-words text-sm font-medium text-foreground">
          {attempt.student_name}
        </p>
        <p className="break-all text-xs text-muted-foreground">{attempt.identifier}</p>
      </div>
      <div className="flex items-center justify-between gap-3 text-xs sm:justify-end">
        <span className="text-muted-foreground">{attemptStatusLabel(attempt.status)}</span>
        {attempt.status === "submitted" ? (
          <span className="font-semibold tabular-nums text-foreground">
            {attempt.score ?? 0} / {attempt.max_score}
          </span>
        ) : null}
      </div>
    </li>
  );
}

function OnlineExamEditorDialog({
  open,
  examId,
  courses,
  onOpenChange,
}: {
  open: boolean;
  examId?: string;
  courses: { value: string; label: string }[];
  onOpenChange: (open: boolean) => void;
}) {
  const examQuery = useOnlineExam(examId ?? "");
  if (examId && !examQuery.data) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl">
          <DialogHeaderWithIcon
            icon={FileQuestion}
            title={examQuery.isError ? "Draft tidak dapat dimuat" : "Memuat draft ujian"}
            description={
              examQuery.isError
                ? "Tutup dialog lalu coba lagi."
                : "Data draft sedang diambil dari course."
            }
          />
          {examQuery.isError ? (
            <Button variant="outline" onClick={() => void examQuery.refetch()}>
              Coba lagi
            </Button>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              Memuat draft…
            </p>
          )}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <OnlineExamEditorForm
      key={examId ?? "new"}
      open={open}
      exam={examQuery.data}
      courses={courses}
      onOpenChange={onOpenChange}
    />
  );
}

function OnlineExamEditorForm({
  open,
  exam,
  courses,
  onOpenChange,
}: {
  open: boolean;
  exam?: OnlineExam;
  courses: { value: string; label: string }[];
  onOpenChange: (open: boolean) => void;
}) {
  const examId = exam?.id;
  const save = useSaveOnlineExam();
  const [values, setValues] = useState<ExamFormState>(() =>
    exam ? examFormFromRecord(exam) : initialExamForm(courses[0]?.value ?? ""),
  );
  const [issues, setIssues] = useState<z.ZodIssue[]>([]);

  function updateQuestion(index: number, next: Partial<ExamQuestionInput>) {
    setValues((current) => ({
      ...current,
      questions: current.questions.map((question, questionIndex) =>
        questionIndex === index ? { ...question, ...next } : question,
      ),
    }));
  }

  function updateOption(questionIndex: number, optionIndex: number, content: string) {
    const question = values.questions[questionIndex];
    if (!question) return;
    updateQuestion(questionIndex, {
      options: question.options.map((option, index) => ({
        ...option,
        content: index === optionIndex ? content : option.content,
      })),
    });
  }

  function setCorrectOption(questionIndex: number, optionIndex: number) {
    const question = values.questions[questionIndex];
    if (!question) return;
    updateQuestion(questionIndex, {
      options: question.options.map((option, index) => ({
        ...option,
        is_correct: index === optionIndex,
      })),
    });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let openAt: string;
    let closeAt: string;
    try {
      openAt = new Date(values.open_at).toISOString();
      closeAt = new Date(values.close_at).toISOString();
    } catch {
      setIssues([
        { code: "custom", path: ["open_at"], message: "Lengkapi jadwal buka dan tutup." },
      ]);
      return;
    }
    const parsed = examWriteSchema.safeParse({ ...values, open_at: openAt, close_at: closeAt });
    if (!parsed.success) {
      setIssues(parsed.error.issues);
      return;
    }
    setIssues([]);
    try {
      await save.mutateAsync({ id: examId, input: parsed.data });
      toast.success(examId ? "Draft ujian diperbarui." : "Draft ujian berhasil disimpan.");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Draft belum dapat disimpan.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !save.isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[min(92dvh,62rem)] max-w-3xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden gap-0 p-0 sm:max-w-3xl">
        <DialogHeaderWithIcon
          icon={FileQuestion}
          title={examId ? "Edit draft ujian" : "Buat ujian online"}
          description="Draft belum terlihat oleh siswa. Setiap ujian memakai satu percobaan pilihan ganda."
          className="border-b border-border px-5 py-4 sm:pl-6 sm:pr-12"
        />
        <form
          id="online-exam-editor"
          onSubmit={submit}
          className="min-h-0 min-w-0 overflow-y-auto"
        >
          <div className="grid min-w-0 gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
              Course
              <SelectField
                variant="form"
                value={values.course_id}
                onValueChange={(value) =>
                  setValues((current) => ({ ...current, course_id: value }))
                }
                placeholder="Pilih course"
                options={courses}
                disabled={Boolean(examId) || !courses.length}
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
              Judul ujian
              <Input
                value={values.title}
                onChange={(event) => {
                  const title = event.currentTarget.value;
                  setValues((current) => ({ ...current, title }));
                }}
                maxLength={180}
                placeholder="Contoh: Penilaian Akhir Bab 1"
                required
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
              Instruksi (opsional)
              <Textarea
                value={values.instructions}
                onChange={(event) => {
                  const instructions = event.currentTarget.value;
                  setValues((current) => ({ ...current, instructions }));
                }}
                maxLength={2000}
                rows={3}
                placeholder="Jelaskan aturan dan petunjuk ujian."
              />
            </label>
            <fieldset className="min-w-0 space-y-1.5 sm:col-span-2" aria-required="true">
              <legend className="text-xs font-medium text-muted-foreground">Waktu mulai</legend>
              <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="online-exam-open-date" className="sr-only">
                    Tanggal mulai
                  </label>
                  <DatePickerField
                    id="online-exam-open-date"
                    value={localDatePart(values.open_at)}
                    onValueChange={(date) =>
                      setValues((current) => ({
                        ...current,
                        open_at: combineLocalDateTime(date, localTimePart(current.open_at)),
                      }))
                    }
                    placeholder="Tanggal mulai"
                    clearable
                  />
                </div>
                <TimePickerField
                  id="online-exam-open-time"
                  label="Waktu mulai"
                  value={localTimePart(values.open_at)}
                  onValueChange={(time) =>
                    setValues((current) => ({
                      ...current,
                      open_at: combineLocalDateTime(localDatePart(current.open_at), time),
                    }))
                  }
                  clearable
                  required
                />
              </div>
            </fieldset>
            <fieldset className="min-w-0 space-y-1.5 sm:col-span-2" aria-required="true">
              <legend className="text-xs font-medium text-muted-foreground">Waktu tutup</legend>
              <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="online-exam-close-date" className="sr-only">
                    Tanggal tutup
                  </label>
                  <DatePickerField
                    id="online-exam-close-date"
                    value={localDatePart(values.close_at)}
                    onValueChange={(date) =>
                      setValues((current) => ({
                        ...current,
                        close_at: combineLocalDateTime(date, localTimePart(current.close_at)),
                      }))
                    }
                    placeholder="Tanggal tutup"
                    clearable
                  />
                </div>
                <TimePickerField
                  id="online-exam-close-time"
                  label="Waktu tutup"
                  value={localTimePart(values.close_at)}
                  onValueChange={(time) =>
                    setValues((current) => ({
                      ...current,
                      close_at: combineLocalDateTime(localDatePart(current.close_at), time),
                    }))
                  }
                  clearable
                  required
                />
              </div>
            </fieldset>
            <p className="text-xs leading-5 text-muted-foreground sm:col-span-2">
              Jadwal mengikuti zona waktu perangkat. Batas akhir tiap percobaan adalah yang
              lebih dulu antara durasi dan waktu tutup.
            </p>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2 sm:max-w-xs">
              Durasi (menit)
              <Input
                type="number"
                min={1}
                max={1440}
                value={values.duration_minutes}
                onChange={(event) => {
                  const durationMinutes = Number(event.currentTarget.value);
                  setValues((current) => ({ ...current, duration_minutes: durationMinutes }));
                }}
                required
              />
            </label>
            <div className="min-w-0 space-y-4 sm:col-span-2">
              {values.questions.map((question, questionIndex) => (
                <section
                  key={questionIndex}
                  className="min-w-0 space-y-3 rounded-xl border border-border p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">Soal {questionIndex + 1}</h3>
                    {values.questions.length > 1 ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setValues((current) => ({
                            ...current,
                            questions: current.questions.filter(
                              (_, index) => index !== questionIndex,
                            ),
                          }))
                        }
                      >
                        Hapus soal
                      </Button>
                    ) : null}
                  </div>
                  <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                    Pertanyaan
                    <Textarea
                      value={question.prompt}
                      onChange={(event) =>
                        updateQuestion(questionIndex, { prompt: event.currentTarget.value })
                      }
                      maxLength={10000}
                      rows={3}
                      placeholder="Tulis pertanyaan ujian."
                      required
                    />
                  </label>
                  <fieldset className="min-w-0 space-y-2">
                    <legend className="text-xs font-medium text-muted-foreground">
                      Pilihan jawaban · tandai satu yang benar
                    </legend>
                    {question.options.map((option, optionIndex) => (
                      <div key={optionIndex} className="flex min-w-0 items-center gap-2">
                        <input
                          type="radio"
                          name={`exam-correct-${questionIndex}`}
                          aria-label={`Tandai pilihan ${optionIndex + 1} sebagai jawaban benar`}
                          checked={option.is_correct}
                          onChange={() => setCorrectOption(questionIndex, optionIndex)}
                          className="size-4 shrink-0 accent-primary"
                        />
                        <Input
                          className="min-w-0 flex-1"
                          value={option.content}
                          onChange={(event) =>
                            updateOption(questionIndex, optionIndex, event.currentTarget.value)
                          }
                          maxLength={2000}
                          placeholder={`Pilihan ${optionIndex + 1}`}
                          required
                        />
                        {question.options.length > 2 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="shrink-0"
                            onClick={() =>
                              updateQuestion(questionIndex, {
                                options: question.options.filter(
                                  (_, index) => index !== optionIndex,
                                ),
                              })
                            }
                          >
                            Hapus
                          </Button>
                        ) : null}
                      </div>
                    ))}
                    {question.options.length < 6 ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateQuestion(questionIndex, {
                            options: [...question.options, { content: "", is_correct: false }],
                          })
                        }
                      >
                        <Plus aria-hidden="true" /> Tambah pilihan
                      </Button>
                    ) : null}
                  </fieldset>
                  <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                    <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
                      Poin
                      <Input
                        type="number"
                        min={0.01}
                        max={1000}
                        step="any"
                        value={question.points}
                        onChange={(event) =>
                          updateQuestion(questionIndex, {
                            points: Number(event.currentTarget.value),
                          })
                        }
                        required
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
                      Pembahasan setelah hasil dibuka
                      <Textarea
                        value={question.explanation}
                        onChange={(event) =>
                          updateQuestion(questionIndex, {
                            explanation: event.currentTarget.value,
                          })
                        }
                        maxLength={5000}
                        rows={2}
                        placeholder="Jelaskan alasan jawaban benar (opsional)."
                      />
                    </label>
                  </div>
                </section>
              ))}
            </div>
            {issues.length ? (
              <ul className="space-y-1 text-xs text-destructive sm:col-span-2" role="alert">
                {issues.map((issue, index) => (
                  <li key={`${issue.path.join(".")}-${index}`}>{issue.message}</li>
                ))}
              </ul>
            ) : null}
            <Button
              type="button"
              variant="outline"
              disabled={values.questions.length >= 50}
              onClick={() =>
                setValues((current) => ({
                  ...current,
                  questions: [...current.questions, newExamQuestion()],
                }))
              }
            >
              <Plus aria-hidden="true" /> Tambah soal
            </Button>
          </div>
          <DialogFooter className="sticky bottom-0 mx-0 mb-0 border-t border-border bg-card/95 backdrop-blur-sm sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={save.isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="online-exam-editor"
              disabled={save.isPending || !courses.length}
            >
              {save.isPending ? "Menyimpan…" : "Simpan draft"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StudentOnlineExamWorkspace() {
  const router = useRouter();
  const exams = useOnlineExams({ page: 1, per_page: 100 });
  const start = useStartOnlineExam();
  const now = useClock();
  const rows = exams.data?.data ?? [];

  async function begin(exam: OnlineExam) {
    try {
      const attempt = await start.mutateAsync(exam.id);
      router.push(`/student/online-exams/attempts/${encodeURIComponent(attempt.id)}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Ujian belum dapat dimulai.");
    }
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Ruang belajar · Penilaian"
        title="Ujian online"
        description="Lihat jadwal ujian untuk course yang kamu ikuti. Setiap ujian hanya memiliki satu percobaan."
      />
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        {exams.isLoading ? (
          <div
            className="grid grid-cols-1 gap-3 p-4 sm:p-5 lg:grid-cols-2"
            role="status"
            aria-label="Memuat ujian"
          >
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                aria-hidden="true"
                className="flex h-36 animate-pulse flex-col justify-between rounded-xl border border-border bg-muted/60 p-4 motion-reduce:animate-none sm:p-5"
              >
                <div className="h-4 w-2/5 rounded-full bg-muted" />
                <div className="space-y-2">
                  <div className="h-5 w-3/4 rounded bg-muted" />
                  <div className="h-4 w-1/2 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {exams.isError ? (
          <div className="p-6 text-center" role="alert">
            <p className="text-sm text-destructive">Jadwal ujian belum dapat dimuat.</p>
            <Button className="mt-3" variant="outline" onClick={() => void exams.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : null}
        {!exams.isLoading && !exams.isError && rows.length === 0 ? (
          <div className="p-8 text-center sm:p-12">
            <FileQuestion
              aria-hidden="true"
              className="mx-auto size-8 text-muted-foreground/60"
            />
            <h2 className="mt-3 text-sm font-semibold">Belum ada ujian terjadwal</h2>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              Ujian yang sudah dibuka Guru akan muncul di sini.
            </p>
          </div>
        ) : null}
        {rows.length ? (
          <ul className="grid grid-cols-1 gap-3 p-4 sm:p-5 lg:grid-cols-2">
            {rows.map((exam) => {
              const openAt = Date.parse(exam.open_at);
              const closeAt = Date.parse(exam.close_at);
              const inWindow = now >= openAt && now < closeAt;
              const attemptId = exam.attempt_id ?? null;
              const canStart = !attemptId && inWindow;
              const status = studentExamStatus(exam, now);
              return (
                <li key={exam.id} className="min-w-0">
                  <article className="flex h-full min-w-0 flex-col gap-4 rounded-xl border border-border p-4 sm:p-5">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full bg-secondary px-2.5 py-1 font-semibold text-secondary-foreground">
                          {status}
                        </span>
                        <span className="text-muted-foreground">{exam.course_name}</span>
                      </p>
                      <h2 className="mt-2 break-words text-base font-semibold text-foreground">
                        {exam.title}
                      </h2>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {formatDateTime(exam.open_at)}–{formatDateTime(exam.close_at)} ·{" "}
                        {exam.duration_minutes} menit · {exam.question_count} soal
                      </p>
                      {exam.attempt_status === "submitted" && !exam.results_published_at ? (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Jawaban terkumpul. Guru belum membuka hasil.
                        </p>
                      ) : null}
                      {exam.results_published_at && exam.score !== undefined ? (
                        <p className="mt-2 text-sm font-semibold tabular-nums text-foreground">
                          Nilai {exam.score} / {exam.max_score}
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-auto flex shrink-0 flex-wrap gap-2">
                      {canStart ? (
                        <Button onClick={() => void begin(exam)} disabled={start.isPending}>
                          {start.isPending ? "Menyiapkan…" : "Mulai ujian"}
                        </Button>
                      ) : exam.attempt_status === "in_progress" && attemptId ? (
                        <Button
                          onClick={() =>
                            router.push(
                              `/student/online-exams/attempts/${encodeURIComponent(attemptId)}`,
                            )
                          }
                        >
                          Lanjutkan
                        </Button>
                      ) : attemptId ? (
                        <Button
                          variant="outline"
                          onClick={() =>
                            router.push(
                              `/student/online-exams/attempts/${encodeURIComponent(attemptId)}`,
                            )
                          }
                        >
                          {exam.results_published_at ? "Lihat hasil" : "Lihat status"}
                        </Button>
                      ) : null}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

export function StudentOnlineExamAttemptWorkspace({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useOnlineExamAttempt(attemptId);
  const submit = useSubmitOnlineExamAttempt(attemptId);
  const now = useClock();
  const attempt = query.data;
  const key = `yuupz:online-exam:answers:${attemptId}`;
  const [answers, setAnswers, clearAnswers] = useStoredExamAnswers(key, attempt?.questions);

  const secondsLeft = attempt
    ? Math.max(0, Math.ceil((Date.parse(attempt.deadline_at) - now) / 1000))
    : 0;
  const timedOut = Boolean(attempt && attempt.status === "in_progress" && secondsLeft <= 0);
  const refetch = query.refetch;

  useEffect(() => {
    if (timedOut) void refetch();
  }, [timedOut, refetch]);

  async function submitAnswers(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!attempt || attempt.status !== "in_progress" || secondsLeft <= 0) return;
    try {
      await submit.mutateAsync({
        answers: (attempt.questions ?? []).map((question) => ({
          question_id: question.id,
          selected_option_id: answers[question.id] ?? "",
        })),
      });
      clearAnswers();
      toast.success("Jawaban ujian berhasil dikumpulkan.");
      await queryClient.invalidateQueries({
        queryKey: onlineExamKeys.list({ page: 1, per_page: 100 }),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Jawaban belum dapat dikumpulkan.");
      if (error instanceof Error && /waktu|berakhir/i.test(error.message)) void refetch();
    }
  }

  if (query.isLoading)
    return (
      <div
        className="h-64 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none"
        role="status"
        aria-label="Memuat ujian"
      />
    );
  if (query.isError || !attempt) {
    return (
      <section
        className="rounded-2xl border border-border bg-card p-6 text-center sm:p-8"
        role="alert"
      >
        <p className="text-sm text-destructive">Status ujian tidak dapat dimuat.</p>
        <Button className="mt-4" variant="outline" onClick={() => void query.refetch()}>
          Coba lagi
        </Button>
      </section>
    );
  }

  const submitted = attempt.status === "submitted";
  const resultsVisible =
    submitted && attempt.results_published_at !== null && attempt.score !== null;
  const answerByQuestion = new Map(
    (attempt.answers ?? []).map((answer) => [answer.question_id, answer]),
  );
  const expired = attempt.status === "expired" || timedOut;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
          Ujian online · Satu percobaan
        </p>
        <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">
          {attempt.exam_title}
        </h1>
        {attempt.instructions ? (
          <p className="text-sm leading-6 text-muted-foreground">{attempt.instructions}</p>
        ) : null}
        {attempt.status === "in_progress" && !expired ? (
          <p
            className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-2 text-sm font-semibold tabular-nums text-secondary-foreground"
            role="timer"
            aria-live="off"
          >
            <Clock3 aria-hidden="true" className="size-4" /> Sisa {formatRemaining(secondsLeft)}
          </p>
        ) : null}
      </header>

      {expired ? (
        <div
          className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm"
          role="status"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="font-semibold">Waktu ujian berakhir</p>
            <p className="mt-1 leading-6 text-muted-foreground">
              Percobaan ini tidak dapat dikirim atau diulang setelah batas waktu. Jawaban yang
              belum terkirim tidak menjadi nilai.
            </p>
          </div>
        </div>
      ) : null}
      {submitted && !resultsVisible ? (
        <div className="rounded-xl border border-border bg-card p-4 text-sm" role="status">
          <p className="font-semibold">Jawaban sudah dikumpulkan</p>
          <p className="mt-1 leading-6 text-muted-foreground">
            Nilai dan pembahasan akan terlihat setelah Guru membuka hasil.
          </p>
        </div>
      ) : null}
      {resultsVisible ? (
        <div className="rounded-xl border border-border bg-card p-4 text-sm" role="status">
          <p className="font-semibold">Hasil sudah dibuka</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
            Nilai {attempt.score}{" "}
            <span className="text-base font-medium text-muted-foreground">
              / {attempt.max_score}
            </span>
          </p>
        </div>
      ) : null}

      {attempt.questions?.length ? (
        <form onSubmit={submitAnswers} className="space-y-4">
          {attempt.questions.map((question, index) => (
            <ExamAttemptQuestion
              key={question.id}
              question={question}
              index={index}
              selected={answers[question.id] ?? ""}
              disabled={submitted || expired}
              result={resultsVisible ? answerByQuestion.get(question.id) : undefined}
              onSelect={(optionId) =>
                setAnswers((current) => ({ ...current, [question.id]: optionId }))
              }
            />
          ))}
          {!submitted && !expired ? (
            <div className="flex justify-end">
              <Button type="submit" disabled={submit.isPending || secondsLeft <= 0}>
                <Send aria-hidden="true" />{" "}
                {submit.isPending ? "Mengumpulkan…" : "Kumpulkan jawaban"}
              </Button>
            </div>
          ) : null}
        </form>
      ) : null}
      {submitted && !resultsVisible ? (
        <Button
          variant="outline"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          <RefreshCw aria-hidden="true" /> Periksa hasil
        </Button>
      ) : null}
      <div>
        <Button variant="outline" onClick={() => router.push("/student/online-exams")}>
          Kembali ke ujian
        </Button>
      </div>
    </div>
  );
}

function ExamAttemptQuestion({
  question,
  index,
  selected,
  disabled,
  result,
  onSelect,
}: {
  question: PracticeQuestion;
  index: number;
  selected: string;
  disabled: boolean;
  result?: NonNullable<OnlineExamAttempt["answers"]>[number];
  onSelect: (optionId: string) => void;
}) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="break-words text-sm font-semibold leading-6 text-foreground">
          {index + 1}. {question.prompt}
        </h2>
        <span className="shrink-0 text-xs text-muted-foreground">{question.points} poin</span>
      </div>
      <fieldset className="grid gap-2">
        <legend className="sr-only">Pilihan untuk soal {index + 1}</legend>
        {question.options.map((option) => {
          const isCorrect = Boolean(result && result.correct_option_id === option.id);
          const wasSelected = result?.selected_option_id === option.id;
          return (
            <label
              key={option.id}
              className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${isCorrect ? "border-primary/40 bg-primary/5" : wasSelected ? "border-destructive/40 bg-destructive/5" : selected === option.id ? "border-primary/40 bg-primary/5" : "border-border hover:bg-muted/60"}`}
            >
              <input
                type="radio"
                name={`exam-question-${question.id}`}
                value={option.id}
                checked={result ? wasSelected : selected === option.id}
                disabled={disabled}
                onChange={() => onSelect(option.id)}
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />
              <span className="min-w-0 flex-1 break-words">{option.content}</span>
              {isCorrect ? (
                <Check aria-label="Jawaban benar" className="size-4 shrink-0 text-primary" />
              ) : null}
            </label>
          );
        })}
      </fieldset>
      {result?.explanation ? (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm leading-6 text-muted-foreground">
          <span className="font-semibold text-foreground">Pembahasan: </span>
          {result.explanation}
        </p>
      ) : null}
    </section>
  );
}

function initialExamForm(courseId: string): ExamFormState {
  return {
    course_id: courseId,
    title: "",
    instructions: "",
    open_at: "",
    close_at: "",
    duration_minutes: 60,
    questions: [newExamQuestion()],
  };
}

function examFormFromRecord(exam: OnlineExam): ExamFormState {
  return {
    course_id: exam.course_id,
    title: exam.title,
    instructions: exam.instructions,
    open_at: dateToLocalInput(exam.open_at),
    close_at: dateToLocalInput(exam.close_at),
    duration_minutes: exam.duration_minutes,
    questions: exam.questions?.map(questionInputFromView) ?? [newExamQuestion()],
  };
}

function newExamQuestion(): ExamQuestionInput {
  return {
    prompt: "",
    explanation: "",
    points: 1,
    options: [
      { content: "", is_correct: false },
      { content: "", is_correct: false },
    ],
  };
}

function questionInputFromView(question: PracticeQuestion): ExamQuestionInput {
  return {
    prompt: question.prompt,
    explanation: question.explanation ?? "",
    points: question.points,
    options: question.options.map((option) => ({
      content: option.content,
      is_correct: Boolean(option.is_correct),
    })),
  };
}

function dateToLocalInput(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function localDatePart(value: string): string {
  const separator = value.indexOf("T");
  return separator < 0 ? value : value.slice(0, separator);
}

function localTimePart(value: string): string {
  const separator = value.indexOf("T");
  return separator < 0 ? "" : value.slice(separator + 1, separator + 6);
}

function combineLocalDateTime(date: string, time: string): string {
  return date || time ? `${date}T${time}` : "";
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Jadwal belum tersedia";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(
    date,
  );
}

function studentExamStatus(exam: OnlineExam, now: number): string {
  if (exam.attempt_status === "in_progress") return "Lanjutkan";
  if (exam.attempt_status === "submitted")
    return exam.results_published_at ? "Hasil dibuka" : "Terkumpul · hasil menunggu";
  if (exam.attempt_status === "expired") return "Waktu habis";
  if (now < Date.parse(exam.open_at)) return "Belum dibuka";
  if (now >= Date.parse(exam.close_at)) return "Jadwal ditutup";
  return "Siap dikerjakan";
}

function attemptStatusLabel(status: OnlineExamAttemptStatus): string {
  return status === "in_progress"
    ? "Sedang mengerjakan"
    : status === "submitted"
      ? "Terkumpul"
      : "Waktu habis";
}

function formatRemaining(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function useStoredExamAnswers(
  key: string,
  questions?: PracticeQuestion[],
): [
  Record<string, string>,
  (
    update:
      Record<string, string> | ((current: Record<string, string>) => Record<string, string>),
  ) => void,
  () => void,
] {
  const subscribe = useCallback(
    (listener: () => void) => {
      let listeners = examAnswerListeners.get(key);
      if (!listeners) {
        listeners = new Set();
        examAnswerListeners.set(key, listeners);
      }
      listeners.add(listener);
      return () => {
        listeners?.delete(listener);
        if (!listeners?.size) examAnswerListeners.delete(key);
      };
    },
    [key],
  );
  const getSnapshot = useCallback(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.sessionStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  }, [key]);
  const stored = useSyncExternalStore(subscribe, getSnapshot, emptyExamAnswerSnapshot);
  const answers = useMemo(() => {
    try {
      const parsed: unknown = stored ? JSON.parse(stored) : {};
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
      const allowed = new Map(
        (questions ?? []).map((question) => [
          question.id,
          new Set(question.options.map((option) => option.id)),
        ]),
      );
      const safeAnswers: Record<string, string> = {};
      for (const [questionId, optionId] of Object.entries(parsed)) {
        if (typeof optionId === "string" && allowed.get(questionId)?.has(optionId)) {
          safeAnswers[questionId] = optionId;
        }
      }
      return safeAnswers;
    } catch {
      return {};
    }
  }, [questions, stored]);
  const setAnswers = useCallback(
    (
      update:
        Record<string, string> | ((current: Record<string, string>) => Record<string, string>),
    ) => {
      const next = typeof update === "function" ? update(answers) : update;
      writeExamAnswerSnapshot(key, JSON.stringify(next));
    },
    [answers, key],
  );
  const clearAnswers = useCallback(() => writeExamAnswerSnapshot(key, null), [key]);
  return [answers, setAnswers, clearAnswers];
}

function writeExamAnswerSnapshot(key: string, value: string | null): void {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    // The server still owns the attempt and its deadline if storage is unavailable.
  }
  examAnswerListeners.get(key)?.forEach((listener) => listener());
}

function emptyExamAnswerSnapshot(): string {
  return "";
}

function useClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, []);
  return now;
}
