"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";
import { ClipboardList, LoaderCircle, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/date-picker-field";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { TimePickerField } from "@/components/ui/time-picker-field";
import { writeAssignmentSchema } from "@/features/assignments/schemas/assignment-schemas";
import { useSaveAssignment } from "@/features/assignments/hooks/use-assignments";
import type {
  AssignmentRecord,
  RubricCriterion,
} from "@/features/assignments/types/assignment";
import type { CourseRecord } from "@/features/academics/types/academic";

type FormValues = {
  course_id: string;
  title: string;
  instructions: string;
  due_date: string;
  due_time: string;
  max_score: number;
  rubric: RubricCriterion[];
};

export function AssignmentEditorDialog({
  open,
  onOpenChange,
  courses,
  assignment,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: CourseRecord[];
  assignment?: AssignmentRecord;
}) {
  const save = useSaveAssignment();
  const [values, setValues] = useState<FormValues>(() => initialValues(assignment, courses));
  const [issues, setIssues] = useState<z.ZodIssue[]>([]);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setIssues((current) => current.filter((issue) => issue.path[0] !== key));
  }

  function updateCriterion(id: string, key: keyof RubricCriterion, value: string | number) {
    setValues((current) => ({
      ...current,
      rubric: current.rubric.map((criterion) =>
        criterion.id !== id
          ? criterion
          : key === "max_score"
            ? { ...criterion, max_score: Number(value) }
            : { ...criterion, [key]: String(value) },
      ),
    }));
    setIssues((current) => current.filter((issue) => issue.path[0] !== "rubric"));
  }

  function issueFor(field: keyof FormValues): string | undefined {
    return issues.find((issue) => issue.path[0] === field)?.message;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dueAt =
      values.due_date && values.due_time
        ? new Date(`${values.due_date}T${values.due_time}:00+07:00`).toISOString()
        : "";
    const parsed = writeAssignmentSchema.safeParse({
      course_id: values.course_id,
      title: values.title,
      instructions: values.instructions,
      due_at: dueAt,
      max_score: values.max_score,
      rubric: values.rubric,
    });
    if (!parsed.success) {
      setIssues(parsed.error.issues);
      return;
    }
    try {
      await save.mutateAsync({ id: assignment?.id, input: parsed.data });
      toast.success(
        assignment ? "Tugas berhasil diperbarui." : "Draft tugas berhasil disimpan.",
      );
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Tugas belum dapat disimpan.");
    }
  }

  const busy = save.isPending;
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !busy && onOpenChange(nextOpen)}>
      <DialogContent
        showCloseButton={!busy}
        className="max-h-[min(92dvh,54rem)] max-w-3xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden gap-0 p-0 sm:max-w-3xl"
      >
        <DialogHeaderWithIcon
          icon={ClipboardList}
          eyebrow="Pembelajaran · Tugas"
          title={assignment ? "Perbarui tugas" : "Buat tugas baru"}
          description="Simpan tugas sebagai draft, lalu publikasikan saat instruksi dan tenggat sudah siap."
          descriptionClassName="max-w-2xl"
          className="border-b border-border px-5 py-4 sm:px-6"
        />

        <form
          id="assignment-editor-form"
          onSubmit={submit}
          className="min-h-0 min-w-0 overflow-y-auto"
        >
          <div className="grid min-w-0 gap-x-5 gap-y-4 p-5 sm:grid-cols-2 sm:p-6">
            <Field
              id="assignment-course"
              label="Course"
              error={issueFor("course_id")}
              className="sm:col-span-2"
            >
              <SelectField
                variant="form"
                id="assignment-course"
                value={values.course_id}
                onValueChange={(value) => update("course_id", value)}
                placeholder="Pilih course"
                disabled={Boolean(assignment)}
                invalid={Boolean(issueFor("course_id"))}
                options={courses.map((course) => ({ value: course.id, label: course.name }))}
              />
            </Field>
            <Field
              id="assignment-title"
              label="Judul"
              error={issueFor("title")}
              className="sm:col-span-2"
            >
              <Input
                id="assignment-title"
                value={values.title}
                onChange={(event) => update("title", event.currentTarget.value)}
                maxLength={180}
                placeholder="Contoh: Esai refleksi Bab 1"
                aria-invalid={Boolean(issueFor("title"))}
                required
              />
            </Field>
            <Field
              id="assignment-instructions"
              label="Instruksi"
              hint="Maksimal 20.000 karakter"
              error={issueFor("instructions")}
              className="sm:col-span-2"
            >
              <Textarea
                id="assignment-instructions"
                value={values.instructions}
                onChange={(event) => update("instructions", event.currentTarget.value)}
                maxLength={20_000}
                rows={6}
                className="resize-y leading-6"
                placeholder="Jelaskan tujuan, langkah pengerjaan, dan hasil yang perlu dikumpulkan."
                aria-invalid={Boolean(issueFor("instructions"))}
                required
              />
            </Field>
            <Field id="assignment-due-date" label="Tanggal tenggat · WIB">
              <DatePickerField
                id="assignment-due-date"
                value={values.due_date}
                onValueChange={(value) => update("due_date", value)}
                placeholder="Pilih tanggal"
              />
            </Field>
            <Field id="assignment-due-time" label="Jam tenggat · WIB">
              <TimePickerField
                id="assignment-due-time"
                label="Jam tenggat WIB"
                value={values.due_time}
                onValueChange={(value) => update("due_time", value)}
                required
                variant="form"
              />
            </Field>
            <Field
              id="assignment-max-score"
              label="Skor maksimal"
              hint="Lebih dari 0 sampai dengan 10.000"
              error={issueFor("max_score")}
            >
              <Input
                id="assignment-max-score"
                type="number"
                min="0.01"
                max="10000"
                step="any"
                value={values.max_score}
                onChange={(event) => {
                  const maxScore = Number(event.currentTarget.value);
                  setValues((current) => ({
                    ...current,
                    max_score: maxScore,
                    rubric:
                      current.rubric.length === 1
                        ? [{ ...current.rubric[0]!, max_score: maxScore }]
                        : current.rubric,
                  }));
                  setIssues((current) =>
                    current.filter((issue) => issue.path[0] !== "max_score"),
                  );
                }}
                aria-invalid={Boolean(issueFor("max_score"))}
                required
              />
            </Field>
            <fieldset className="space-y-3 rounded-xl border border-border bg-background p-4 sm:col-span-2">
              <legend className="px-1 text-sm font-semibold text-foreground">
                Rubrik penilaian
              </legend>
              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={values.rubric.length > 0}
                  onChange={(event) => {
                    const enabled = event.currentTarget.checked;
                    if (enabled) {
                      setValues((current) => ({
                        ...current,
                        rubric: current.rubric.length
                          ? current.rubric
                          : [
                              {
                                id: createCriterionId(),
                                title: "Kriteria 1",
                                description: "",
                                max_score: current.max_score,
                              },
                            ],
                      }));
                    } else {
                      setValues((current) => ({ ...current, rubric: [] }));
                    }
                    setIssues((current) =>
                      current.filter((issue) => issue.path[0] !== "rubric"),
                    );
                  }}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span>
                  Gunakan rubrik untuk menilai per kriteria
                  <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                    Total poin kriteria harus sama dengan skor maksimal tugas.
                  </span>
                </span>
              </label>
              {values.rubric.length ? (
                <div className="space-y-3">
                  {values.rubric.map((criterion, index) => (
                    <div
                      key={criterion.id}
                      className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_140px_auto] sm:items-end"
                    >
                      <div className="space-y-1.5">
                        <Label htmlFor={`rubric-title-${criterion.id}`}>Nama kriteria</Label>
                        <Input
                          id={`rubric-title-${criterion.id}`}
                          value={criterion.title}
                          onChange={(event) =>
                            updateCriterion(criterion.id, "title", event.currentTarget.value)
                          }
                          maxLength={100}
                          placeholder={`Contoh: Ketepatan konsep ${index + 1}`}
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor={`rubric-score-${criterion.id}`}>Poin maksimal</Label>
                        <Input
                          id={`rubric-score-${criterion.id}`}
                          type="number"
                          min="0.01"
                          max={values.max_score}
                          step="any"
                          value={criterion.max_score}
                          onChange={(event) =>
                            updateCriterion(
                              criterion.id,
                              "max_score",
                              Number(event.currentTarget.value),
                            )
                          }
                          required
                        />
                      </div>
                      {values.rubric.length > 1 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Hapus kriteria ${criterion.title || index + 1}`}
                          onClick={() =>
                            setValues((current) => ({
                              ...current,
                              rubric: current.rubric.filter((item) => item.id !== criterion.id),
                            }))
                          }
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      ) : null}
                      <div className="space-y-1.5 sm:col-span-3">
                        <Label htmlFor={`rubric-description-${criterion.id}`}>
                          Deskripsi{" "}
                          <span className="font-normal text-muted-foreground">· opsional</span>
                        </Label>
                        <Textarea
                          id={`rubric-description-${criterion.id}`}
                          value={criterion.description}
                          onChange={(event) =>
                            updateCriterion(
                              criterion.id,
                              "description",
                              event.currentTarget.value,
                            )
                          }
                          maxLength={500}
                          rows={2}
                          placeholder="Jelaskan aspek yang akan dinilai."
                        />
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground" aria-live="polite">
                      Total rubrik:{" "}
                      {values.rubric.reduce((sum, item) => sum + item.max_score, 0)} /{" "}
                      {values.max_score} poin
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={values.rubric.length >= 12}
                      onClick={() =>
                        setValues((current) => ({
                          ...current,
                          rubric: [
                            ...current.rubric,
                            {
                              id: createCriterionId(),
                              title: "",
                              description: "",
                              max_score: 1,
                            },
                          ],
                        }))
                      }
                    >
                      <Plus aria-hidden="true" /> Tambah kriteria
                    </Button>
                  </div>
                </div>
              ) : null}
              {issueFor("rubric") ? (
                <p className="text-xs text-destructive" role="alert">
                  {issueFor("rubric")}
                </p>
              ) : null}
            </fieldset>
            {issues.some((issue) => issue.path[0] === "due_at") ? (
              <p className="text-xs text-destructive sm:col-span-2" role="alert">
                {issues.find((issue) => issue.path[0] === "due_at")?.message}
              </p>
            ) : null}
          </div>
          <DialogFooter className="sticky bottom-0 mx-0 mb-0 border-border bg-card/95 backdrop-blur-sm sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="assignment-editor-form"
              disabled={busy || courses.length === 0}
              className="min-w-36"
            >
              {busy ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {busy ? "Menyimpan…" : "Simpan draft"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p className="text-xs leading-5 text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function defaultWibDeadline(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}

function initialValues(
  assignment: AssignmentRecord | undefined,
  courses: CourseRecord[],
): FormValues {
  const localDue = assignment ? new Date(assignment.due_at) : defaultWibDeadline();
  return {
    course_id: assignment?.course_id ?? courses[0]?.id ?? "",
    title: assignment?.title ?? "",
    instructions: assignment?.instructions ?? "",
    due_date: formatDateInWib(localDue),
    due_time: assignment ? formatTimeInWib(localDue) : "23:59",
    max_score: assignment?.max_score ?? 100,
    rubric: assignment?.rubric ?? [],
  };
}

function createCriterionId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `criterion-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
}

function formatDateInWib(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function formatTimeInWib(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}
