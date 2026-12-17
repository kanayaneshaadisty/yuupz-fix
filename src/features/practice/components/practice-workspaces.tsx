"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Plus,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import { useMaterials } from "@/features/materials/hooks/use-materials";
import {
  usePracticeAttempt,
  usePracticeQuizzes,
  usePublishPracticeQuiz,
  useSavePracticeQuiz,
  useStartPracticeAttempt,
  useSubmitPracticeAttempt,
} from "@/features/practice/hooks/use-practice";
import { practiceWriteSchema } from "@/features/practice/schemas/practice-schemas";
import type { PracticeQuiz } from "@/features/practice/types/practice";
import type { Role } from "@/domain/identity/roles";
import type { PracticeWriteInput } from "@/features/practice/services/practice-service";

const PAGE_SIZE = 20;

export function PracticeWorkspace({
  actorRole,
  student = false,
}: {
  actorRole: Role;
  student?: boolean;
}) {
  const router = useRouter();
  const courses = useAllCourses();
  const [courseId, setCourseId] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<PracticeQuiz>();
  const quizzes = usePracticeQuizzes({
    courseId: courseId === "all" ? undefined : courseId,
    page,
    per_page: PAGE_SIZE,
  });
  const publish = usePublishPracticeQuiz();
  const start = useStartPracticeAttempt();
  const canManage = actorRole === "teacher";
  const records = useMemo(
    () =>
      (quizzes.data?.data ?? []).filter((quiz) =>
        `${quiz.title} ${quiz.course_name}`
          .toLocaleLowerCase("id")
          .includes(search.trim().toLocaleLowerCase("id")),
      ),
    [quizzes.data?.data, search],
  );
  const pages = Math.max(1, quizzes.data?.meta.total_pages ?? 1);
  const courseOptions =
    courses.data?.map((course) => ({ value: course.id, label: course.name })) ?? [];

  async function publishQuiz(quiz: PracticeQuiz) {
    try {
      await publish.mutateAsync(quiz.id);
      toast.success(`Kuis “${quiz.title}” berhasil dipublikasikan.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Kuis belum dapat dipublikasikan.");
    }
  }

  async function begin(quiz: PracticeQuiz) {
    try {
      const attempt = await start.mutateAsync(quiz.id);
      router.push(`/student/practice/attempts/${encodeURIComponent(attempt.id)}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Kuis belum dapat dimulai.");
    }
  }

  return (
    <div className="space-y-7">
      <WorkspacePageHeader
        eyebrow={student ? "Ruang belajar · Latihan" : "Ruang mengajar · Latihan"}
        title="Kuis latihan"
        description={
          student
            ? "Latih pemahaman materi lewat kuis dari course yang kamu ikuti."
            : canManage
              ? "Susun kuis pilihan ganda untuk course, lalu publikasikan saat siap."
              : "Tinjau kuis latihan dan status publikasinya pada course sekolah."
        }
        actions={
          canManage ? (
            <Button
              className="w-full sm:w-auto"
              onClick={() => {
                setEditing(undefined);
                setEditorOpen(true);
              }}
              disabled={!courseOptions.length}
            >
              <Plus aria-hidden="true" /> Buat kuis
            </Button>
          ) : undefined
        }
      />

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.75fr)] sm:items-end sm:p-5">
          <label className="relative block sm:w-full">
            <span className="sr-only">Cari kuis</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Cari judul kuis atau course"
              className="h-10 pl-9"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:w-full">
            <span>Course</span>
            <SelectField
              value={courseId}
              variant="filter"
              onValueChange={(value) => {
                setCourseId(value);
                setPage(1);
              }}
              placeholder="Semua course"
              options={[{ value: "all", label: "Semua course" }, ...courseOptions]}
            />
          </label>
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Daftar kuis</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {quizzes.data?.meta.total ?? 0} kuis ditemukan
            </p>
          </div>
          {courses.isLoading ? (
            <span className="text-xs text-muted-foreground">Memuat course…</span>
          ) : null}
        </div>
        {quizzes.isLoading ? (
          <div
            role="status"
            aria-label="Memuat daftar kuis"
            className="grid grid-cols-1 gap-3 px-4 pb-5 sm:px-5 lg:grid-cols-2"
          >
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                aria-hidden="true"
                className="flex h-32 animate-pulse flex-col justify-between rounded-xl border border-border bg-muted/60 p-4 sm:p-5"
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
        {quizzes.isError ? (
          <div className="px-5 py-9 text-center">
            <p className="text-sm text-destructive">Kuis belum dapat dimuat.</p>
            <Button className="mt-3" variant="outline" onClick={() => void quizzes.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : null}
        {!quizzes.isLoading && !quizzes.isError && records.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <CircleHelp
              aria-hidden="true"
              className="mx-auto size-8 text-muted-foreground/60"
            />
            <h2 className="mt-3 text-sm font-semibold">Belum ada kuis</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Kuis latihan yang tersedia akan tampil di sini.
            </p>
          </div>
        ) : null}
        {records.length ? (
          <div className="grid grid-cols-1 gap-3 px-4 pb-5 sm:px-5 lg:grid-cols-2">
            {records.map((quiz) => (
              <article
                key={quiz.id}
                className="flex h-full min-w-0 flex-col gap-4 rounded-xl border border-border p-4 sm:p-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${quiz.status === "published" ? "bg-brand-success-soft text-brand-success-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {quiz.status === "published" ? "Dipublikasikan" : "Draft"}
                    </span>
                    <span className="text-xs text-muted-foreground">{quiz.course_name}</span>
                  </div>
                  <h3 className="mt-2 break-words text-sm font-semibold text-foreground">
                    {quiz.title}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {quiz.question_count} pertanyaan · {quiz.max_score} poin · Maks.{" "}
                    {quiz.max_attempts} percobaan
                    {student && quiz.best_score != null
                      ? ` · Skor terbaik ${quiz.best_score}`
                      : ""}
                  </p>
                </div>
                <div className="mt-auto flex shrink-0 flex-wrap gap-2">
                  {student ? (
                    <Button onClick={() => void begin(quiz)} disabled={start.isPending}>
                      {start.isPending ? "Menyiapkan…" : "Mulai kuis"}
                    </Button>
                  ) : canManage && quiz.status === "draft" ? (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setEditing(quiz);
                          setEditorOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        onClick={() => void publishQuiz(quiz)}
                        disabled={publish.isPending}
                      >
                        <Send aria-hidden="true" /> Publikasikan
                      </Button>
                    </>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : null}
        {pages > 1 ? (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-5">
            <span className="text-xs text-muted-foreground">
              Halaman {page} dari {pages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <ChevronLeft aria-hidden="true" /> Sebelumnya
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= pages}
                onClick={() => setPage((value) => Math.min(pages, value + 1))}
              >
                Berikutnya <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}
      </section>
      {editorOpen ? (
        <PracticeEditorDialog
          key={editing?.id ?? "new"}
          open
          onOpenChange={(open) => {
            setEditorOpen(open);
            if (!open) setEditing(undefined);
          }}
          courses={courseOptions}
          quiz={editing}
        />
      ) : null}
    </div>
  );
}

function PracticeEditorDialog({
  open,
  onOpenChange,
  courses,
  quiz,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: { value: string; label: string }[];
  quiz?: PracticeQuiz;
}) {
  const save = useSavePracticeQuiz();
  const [values, setValues] = useState<PracticeWriteInput>(() => ({
    course_id: quiz?.course_id ?? courses[0]?.value ?? "",
    material_id: quiz?.material_id ?? null,
    title: quiz?.title ?? "",
    instructions: quiz?.instructions ?? "",
    position: quiz?.position ?? 1,
    max_attempts: quiz?.max_attempts ?? 3,
    questions: quiz?.questions.map((question) => ({
      prompt: question.prompt,
      explanation: question.explanation ?? "",
      points: question.points,
      options: question.options.map((option) => ({
        content: option.content,
        is_correct: Boolean(option.is_correct),
      })),
    })) ?? [newQuestion()],
  }));
  const materials = useMaterials({
    courseId: values.course_id || undefined,
    search: "",
    page: 1,
    per_page: 100,
  });
  const [issues, setIssues] = useState<z.ZodIssue[]>([]);
  function updateQuestion(
    index: number,
    next: Partial<PracticeWriteInput["questions"][number]>,
  ) {
    setValues((current) => ({
      ...current,
      questions: current.questions.map((question, i) =>
        i === index ? { ...question, ...next } : question,
      ),
    }));
  }
  function updateOption(questionIndex: number, optionIndex: number, content: string) {
    const question = values.questions[questionIndex];
    updateQuestion(questionIndex, {
      options: question.options.map((option, index) => ({
        ...option,
        content: index === optionIndex ? content : option.content,
      })),
    });
  }
  function markCorrect(questionIndex: number, optionIndex: number) {
    updateQuestion(questionIndex, {
      options: values.questions[questionIndex].options.map((option, index) => ({
        ...option,
        is_correct: index === optionIndex,
      })),
    });
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = practiceWriteSchema.safeParse(values);
    if (!parsed.success) {
      setIssues(parsed.error.issues);
      return;
    }
    try {
      await save.mutateAsync({ id: quiz?.id, input: parsed.data });
      toast.success(quiz ? "Kuis berhasil diperbarui." : "Draft kuis berhasil disimpan.");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Kuis belum dapat disimpan.");
    }
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !save.isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[min(92dvh,58rem)] max-w-3xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden gap-0 p-0 sm:max-w-3xl">
        <DialogHeaderWithIcon
          icon={CircleHelp}
          title={quiz ? "Perbarui kuis" : "Buat kuis latihan"}
          description="Simpan sebagai draft. Setiap pertanyaan harus memiliki tepat satu jawaban benar."
          className="border-b border-border px-5 py-4 sm:pl-6 sm:pr-12"
        />
        <form
          id="practice-editor"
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
                  setValues((current) => ({ ...current, course_id: value, material_id: null }))
                }
                disabled={Boolean(quiz)}
                placeholder="Pilih course"
                options={courses}
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
              Materi terkait (opsional)
              <SelectField
                variant="form"
                value={values.material_id ?? "none"}
                onValueChange={(value) =>
                  setValues((current) => ({
                    ...current,
                    material_id: value === "none" ? null : value,
                  }))
                }
                placeholder="Tanpa materi terkait"
                options={[
                  { value: "none", label: "Tanpa materi terkait" },
                  ...(materials.data?.data.map((material) => ({
                    value: material.id,
                    label: `${material.title}${material.status === "draft" ? " · Draft" : ""}`,
                  })) ?? []),
                ]}
                disabled={!values.course_id || materials.isLoading}
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
              Judul kuis
              <Input
                value={values.title}
                onChange={(event) => {
                  const title = event.currentTarget.value;
                  setValues((current) => ({ ...current, title }));
                }}
                maxLength={180}
                placeholder="Contoh: Operasi Pecahan Bab 2"
                required
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
              Instruksi
              <Textarea
                value={values.instructions}
                onChange={(event) => {
                  const instructions = event.currentTarget.value;
                  setValues((current) => ({ ...current, instructions }));
                }}
                maxLength={2000}
                rows={3}
                placeholder="Jelaskan tujuan kuis dan cara mengerjakannya."
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
              Urutan
              <Input
                type="number"
                min="1"
                max="1000"
                value={values.position}
                onChange={(event) => {
                  const position = Number(event.currentTarget.value);
                  setValues((current) => ({ ...current, position }));
                }}
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
              Maksimal percobaan
              <Input
                type="number"
                min="1"
                max="99"
                value={values.max_attempts}
                onChange={(event) => {
                  const max_attempts = Number(event.currentTarget.value);
                  setValues((current) => ({ ...current, max_attempts }));
                }}
              />
            </label>
            <div className="min-w-0 space-y-4 sm:col-span-2">
              {values.questions.map((question, questionIndex) => (
                <section
                  key={questionIndex}
                  className="min-w-0 space-y-3 rounded-xl border border-border p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">Pertanyaan {questionIndex + 1}</h3>
                    {values.questions.length > 1 ? (
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Hapus pertanyaan ${questionIndex + 1}`}
                        onClick={() =>
                          setValues((current) => ({
                            ...current,
                            questions: current.questions.filter(
                              (_, index) => index !== questionIndex,
                            ),
                          }))
                        }
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                  <Textarea
                    value={question.prompt}
                    onChange={(event) =>
                      updateQuestion(questionIndex, { prompt: event.currentTarget.value })
                    }
                    maxLength={10000}
                    rows={3}
                    placeholder="Tulis pertanyaan"
                    required
                  />
                  <div className="min-w-0 space-y-2">
                    {question.options.map((option, optionIndex) => (
                      <div key={optionIndex} className="flex min-w-0 items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${questionIndex}`}
                          aria-label={`Tandai pilihan ${optionIndex + 1} sebagai jawaban benar`}
                          checked={option.is_correct}
                          onChange={() => markCorrect(questionIndex, optionIndex)}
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
                        <span className="sr-only">
                          {option.is_correct ? "Jawaban benar" : "Pilihan jawaban"}
                        </span>
                        {question.options.length > 2 ? (
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            className="shrink-0"
                            aria-label={`Hapus pilihan ${optionIndex + 1}`}
                            onClick={() =>
                              updateQuestion(questionIndex, {
                                options: question.options.filter(
                                  (_, index) => index !== optionIndex,
                                ),
                              })
                            }
                          >
                            <Trash2 aria-hidden="true" />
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
                  </div>
                  <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                    Nilai pertanyaan
                    <Input
                      type="number"
                      min="0.01"
                      max="1000"
                      step="any"
                      value={question.points}
                      onChange={(event) =>
                        updateQuestion(questionIndex, {
                          points: Number(event.currentTarget.value),
                        })
                      }
                    />
                  </label>
                  <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                    Pembahasan setelah dikumpulkan
                    <Textarea
                      value={question.explanation}
                      onChange={(event) =>
                        updateQuestion(questionIndex, {
                          explanation: event.currentTarget.value,
                        })
                      }
                      maxLength={5000}
                      rows={2}
                      placeholder="Jelaskan pembahasan jawaban (opsional)."
                    />
                  </label>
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
                  questions: [...current.questions, newQuestion()],
                }))
              }
            >
              <Plus aria-hidden="true" /> Tambah pertanyaan
            </Button>
          </div>
          <DialogFooter className="sticky bottom-0 mx-0 mb-0 border-border bg-card/95 backdrop-blur-sm sm:px-6">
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
              form="practice-editor"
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

export function PracticeAttemptWorkspace({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const attemptQuery = usePracticeAttempt(attemptId);
  const submit = useSubmitPracticeAttempt(attemptId);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const attempt = attemptQuery.data;
  async function submitAttempt(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!attempt) return;
    try {
      await submit.mutateAsync({
        answers: (attempt.questions ?? []).map((question) => ({
          question_id: question.id,
          selected_option_id: answers[question.id] ?? "",
        })),
      });
      toast.success("Jawaban berhasil dikumpulkan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Jawaban belum dapat dikumpulkan.");
    }
  }
  if (attemptQuery.isLoading)
    return <div className="h-64 animate-pulse rounded-2xl bg-muted" />;
  if (attemptQuery.isError || !attempt)
    return (
      <section className="rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-destructive">Percobaan kuis tidak dapat dimuat.</p>
        <Button className="mt-4" variant="outline" onClick={() => void attemptQuery.refetch()}>
          Coba lagi
        </Button>
      </section>
    );
  const submitted = attempt.status === "submitted";
  const answerByQuestion = new Map(
    (attempt.answers ?? []).map((answer) => [answer.question_id, answer]),
  );
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
          Kuis latihan · Percobaan {attempt.attempt_number}
        </p>
        <h1 className="text-3xl font-semibold tracking-[-0.045em]">{attempt.quiz_title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {submitted
            ? `Skor ${attempt.score ?? 0} dari ${attempt.max_score}`
            : "Pilih satu jawaban untuk setiap pertanyaan, lalu kumpulkan."}
        </p>
      </header>
      <form onSubmit={submitAttempt} className="space-y-4">
        {(attempt.questions ?? []).map((question, index) => {
          const answer = answerByQuestion.get(question.id);
          return (
            <section
              key={question.id}
              className="space-y-4 rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-sm font-semibold leading-6">
                  {index + 1}. {question.prompt}
                </h2>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {question.points} poin
                </span>
              </div>
              <div className="grid gap-2">
                {question.options.map((option) => {
                  const selected = submitted
                    ? answer?.selected_option_id === option.id
                    : answers[question.id] === option.id;
                  const correct = submitted && answer?.correct_option_id === option.id;
                  return (
                    <label
                      key={option.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition-colors ${correct ? "border-brand-success-foreground/40 bg-brand-success-soft" : selected && submitted ? "border-destructive/40 bg-destructive/5" : selected ? "border-primary/40 bg-primary/5" : "border-border hover:bg-muted/60"}`}
                    >
                      <input
                        type="radio"
                        name={question.id}
                        checked={selected}
                        disabled={submitted}
                        onChange={() =>
                          setAnswers((current) => ({ ...current, [question.id]: option.id }))
                        }
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span className="flex-1">{option.content}</span>
                      {correct ? (
                        <Check
                          aria-label="Jawaban benar"
                          className="size-4 text-brand-success-foreground"
                        />
                      ) : null}
                    </label>
                  );
                })}
              </div>
              {submitted && answer?.explanation ? (
                <p className="rounded-lg bg-muted px-3 py-2 text-sm leading-6 text-muted-foreground">
                  <span className="font-semibold text-foreground">Pembahasan: </span>
                  {answer.explanation}
                </p>
              ) : null}
            </section>
          );
        })}
        {submitted ? (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/student/practice")}
            >
              Kembali ke kuis
            </Button>
          </div>
        ) : (
          <div className="flex justify-end">
            <Button type="submit" disabled={submit.isPending || !attempt.questions?.length}>
              <Send aria-hidden="true" />{" "}
              {submit.isPending ? "Mengumpulkan…" : "Kumpulkan jawaban"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}

function newQuestion(): PracticeWriteInput["questions"][number] {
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
