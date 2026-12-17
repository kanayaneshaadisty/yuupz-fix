"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useState,
  type FormEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpenText,
  CalendarDays,
  LibraryBig,
  LoaderCircle,
  Trash2,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { academicKeys } from "@/features/academics/hooks/use-academics";
import * as academicService from "@/features/academics/services/academic-service";
import {
  createAcademicYearSchema,
  createClassGroupSchema,
  createCourseSchema,
  createSubjectSchema,
  updateAcademicYearSchema,
  updateClassGroupSchema,
  updateCourseSchema,
  updateSubjectSchema,
} from "@/features/academics/schemas/academic-schemas";
import type {
  AcademicYearRecord,
  ClassGroupRecord,
  CourseRecord,
  SubjectRecord,
} from "@/features/academics/types/academic";

export type AcademicEntityEditor =
  | { kind: "year"; record?: AcademicYearRecord }
  | { kind: "class"; record?: ClassGroupRecord }
  | { kind: "subject"; record?: SubjectRecord }
  | { kind: "course"; record?: CourseRecord };

export type AcademicEntityDelete =
  | { kind: "year"; id: string; name: string }
  | { kind: "class"; id: string; name: string }
  | { kind: "subject"; id: string; name: string }
  | { kind: "course"; id: string; name: string };

type EditorOptions = {
  years: AcademicYearRecord[];
  classes: ClassGroupRecord[];
  subjects: SubjectRecord[];
};

const entityLabels = {
  year: { singular: "tahun ajaran", heading: "Tahun ajaran" },
  class: { singular: "kelas", heading: "Kelas" },
  subject: { singular: "mata pelajaran", heading: "Mata pelajaran" },
  course: { singular: "course", heading: "Course" },
} as const;

const entityIcons = {
  year: CalendarDays,
  class: UsersRound,
  subject: BookOpenText,
  course: LibraryBig,
} as const;

export function AcademicEntityEditorDialog({
  entity,
  options,
  onOpenChange,
  onManageStructure,
}: {
  entity: AcademicEntityEditor;
  options: EditorOptions;
  onOpenChange: (open: boolean) => void;
  onManageStructure?: () => void;
}) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [selectValues, setSelectValues] = useState<Record<string, string>>({});
  const initialYear = entity.kind === "course" ? (entity.record?.academic_year.id ?? "") : "";
  const [selectedYear, setSelectedYear] = useState(initialYear);
  const isEditing = Boolean(entity.record);
  const title = (isEditing ? "Edit " : "Tambah ") + entityLabels[entity.kind].singular;
  const chosen = (name: string, fallback = "") => selectValues[name] ?? fallback;
  const setChoice = (name: string, value: string) =>
    setSelectValues((current) => ({ ...current, [name]: value }));
  const availableClasses = options.classes.filter(
    (group) => group.academic_year_id === selectedYear,
  );
  const chosenClass =
    selectValues.class_group_id ??
    (entity.kind === "course" && entity.record?.academic_year.id === selectedYear
      ? entity.record.class_group.id
      : "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setServerError("");
    setFieldErrors({});
    const form = new FormData(event.currentTarget);
    const raw = Object.fromEntries(form.entries());

    try {
      switch (entity.kind) {
        case "year": {
          const schema = isEditing ? updateAcademicYearSchema : createAcademicYearSchema;
          const parsed = schema.safeParse(raw);
          if (!parsed.success) return showValidation(parsed.error);
          if (entity.record)
            await academicService.updateAcademicYear(entity.record.id, parsed.data);
          else await academicService.createAcademicYear(parsed.data);
          break;
        }
        case "class": {
          const schema = isEditing ? updateClassGroupSchema : createClassGroupSchema;
          const parsed = schema.safeParse({ ...raw, grade_level: Number(raw.grade_level) });
          if (!parsed.success) return showValidation(parsed.error);
          if (entity.record)
            await academicService.updateClassGroup(entity.record.id, parsed.data);
          else await academicService.createClassGroup(parsed.data);
          break;
        }
        case "subject": {
          const schema = isEditing ? updateSubjectSchema : createSubjectSchema;
          const parsed = schema.safeParse(raw);
          if (!parsed.success) return showValidation(parsed.error);
          if (entity.record) await academicService.updateSubject(entity.record.id, parsed.data);
          else await academicService.createSubject(parsed.data);
          break;
        }
        case "course": {
          if (entity.record) {
            const parsed = updateCourseSchema.safeParse(raw);
            if (!parsed.success) return showValidation(parsed.error);
            await academicService.updateCourse(entity.record.id, parsed.data);
          } else {
            const parsed = createCourseSchema.safeParse(raw);
            if (!parsed.success) return showValidation(parsed.error);
            await academicService.createCourse(parsed.data);
          }
          break;
        }
      }
      await invalidateAcademicData(queryClient);
      toast.success(
        entityLabels[entity.kind].heading +
          " berhasil " +
          (isEditing ? "diperbarui." : "ditambahkan."),
      );
      onOpenChange(false);
    } catch (error) {
      setServerError(
        error instanceof Error ? error.message : "Data belum dapat disimpan. Coba lagi.",
      );
    } finally {
      setPending(false);
    }
  }

  function showValidation(error: z.ZodError) {
    const next: Record<string, string> = {};
    for (const issue of error.issues) {
      const key = String(issue.path[0] ?? "form");
      next[key] ??= issue.message;
    }
    setFieldErrors(next);
  }

  const hiddenSelect = (name: string, value: string) => (
    <input type="hidden" name={name} value={value} />
  );

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(90dvh,52rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeaderWithIcon
          icon={entityIcons[entity.kind]}
          title={title}
          description={
            isEditing
              ? "Perubahan diperiksa kembali oleh server agar relasi akademik tetap aman."
              : "Isi data yang diperlukan. Relasi akan divalidasi sebelum disimpan."
          }
        />

        <form id="academic-entity-form" onSubmit={submit} noValidate className="space-y-4">
          {entity.kind === "year" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="name" label="Nama tahun ajaran" error={fieldErrors.name}>
                <Input
                  name="name"
                  defaultValue={entity.record?.name ?? ""}
                  placeholder="2026/2027"
                  maxLength={80}
                  required
                  aria-invalid={Boolean(fieldErrors.name)}
                />
              </Field>
              <Field name="status" label="Status" error={fieldErrors.status}>
                <SelectField
                  ariaLabel="Status tahun ajaran"
                  value={chosen("status", entity.record?.status ?? "active")}
                  onValueChange={(value) => setChoice("status", value)}
                  placeholder="Pilih status"
                  invalid={Boolean(fieldErrors.status)}
                  options={[
                    { value: "active", label: "Aktif" },
                    { value: "inactive", label: "Nonaktif" },
                  ]}
                />
                {hiddenSelect("status", chosen("status", entity.record?.status ?? "active"))}
              </Field>
              <Field name="starts_on" label="Tanggal mulai" error={fieldErrors.starts_on}>
                <Input
                  name="starts_on"
                  type="date"
                  defaultValue={entity.record?.starts_on.slice(0, 10) ?? ""}
                  required
                  aria-invalid={Boolean(fieldErrors.starts_on)}
                />
              </Field>
              <Field name="ends_on" label="Tanggal akhir" error={fieldErrors.ends_on}>
                <Input
                  name="ends_on"
                  type="date"
                  defaultValue={entity.record?.ends_on.slice(0, 10) ?? ""}
                  required
                  aria-invalid={Boolean(fieldErrors.ends_on)}
                />
              </Field>
            </div>
          ) : null}

          {entity.kind === "class" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                name="academic_year_id"
                label="Tahun ajaran"
                error={fieldErrors.academic_year_id}
              >
                <SelectField
                  ariaLabel="Tahun ajaran kelas"
                  value={chosen("academic_year_id", entity.record?.academic_year_id ?? "")}
                  onValueChange={(value) => setChoice("academic_year_id", value)}
                  placeholder="Pilih tahun ajaran"
                  invalid={Boolean(fieldErrors.academic_year_id)}
                  options={options.years.map((year) => ({ value: year.id, label: year.name }))}
                />
                {hiddenSelect(
                  "academic_year_id",
                  chosen("academic_year_id", entity.record?.academic_year_id ?? ""),
                )}
              </Field>
              <Field name="name" label="Nama kelas" error={fieldErrors.name}>
                <Input
                  name="name"
                  defaultValue={entity.record?.name ?? ""}
                  placeholder="XII RPL 1"
                  maxLength={80}
                  required
                  aria-invalid={Boolean(fieldErrors.name)}
                />
              </Field>
              <Field name="grade_level" label="Tingkat kelas" error={fieldErrors.grade_level}>
                <Input
                  name="grade_level"
                  type="number"
                  min={1}
                  max={12}
                  defaultValue={entity.record?.grade_level ?? 10}
                  required
                  aria-invalid={Boolean(fieldErrors.grade_level)}
                />
              </Field>
              {!options.years.length ? (
                <div className="space-y-2 text-sm text-muted-foreground sm:col-span-2">
                  <p>Buat tahun ajaran terlebih dahulu sebelum menambahkan kelas.</p>
                  {onManageStructure ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onManageStructure}
                    >
                      Kelola tahun ajaran
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {entity.kind === "subject" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="code" label="Kode mata pelajaran" error={fieldErrors.code}>
                <Input
                  name="code"
                  defaultValue={entity.record?.code ?? ""}
                  placeholder="MTK"
                  maxLength={32}
                  autoCapitalize="characters"
                  required
                  aria-invalid={Boolean(fieldErrors.code)}
                />
              </Field>
              <Field name="name" label="Nama mata pelajaran" error={fieldErrors.name}>
                <Input
                  name="name"
                  defaultValue={entity.record?.name ?? ""}
                  placeholder="Matematika Terapan"
                  maxLength={120}
                  required
                  aria-invalid={Boolean(fieldErrors.name)}
                />
              </Field>
            </div>
          ) : null}

          {entity.kind === "course" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="name" label="Nama course" error={fieldErrors.name}>
                <Input
                  name="name"
                  defaultValue={entity.record?.name ?? ""}
                  placeholder="Matematika - XII RPL 1"
                  maxLength={160}
                  required
                  aria-invalid={Boolean(fieldErrors.name)}
                />
              </Field>
              <Field
                name="academic_year_id"
                label="Tahun ajaran"
                error={fieldErrors.academic_year_id}
              >
                <SelectField
                  ariaLabel="Tahun ajaran course"
                  value={selectedYear}
                  onValueChange={(value) => {
                    setSelectedYear(value);
                    setChoice("academic_year_id", value);
                    setChoice("class_group_id", "");
                  }}
                  placeholder="Pilih tahun ajaran"
                  invalid={Boolean(fieldErrors.academic_year_id)}
                  options={options.years.map((year) => ({ value: year.id, label: year.name }))}
                />
                {hiddenSelect("academic_year_id", selectedYear)}
              </Field>
              <Field name="class_group_id" label="Kelas" error={fieldErrors.class_group_id}>
                <SelectField
                  ariaLabel="Kelas course"
                  value={chosenClass}
                  onValueChange={(value) => setChoice("class_group_id", value)}
                  placeholder="Pilih kelas"
                  disabled={!selectedYear || !availableClasses.length}
                  invalid={Boolean(fieldErrors.class_group_id)}
                  options={availableClasses.map((group) => ({
                    value: group.id,
                    label: group.name,
                  }))}
                />
                {hiddenSelect("class_group_id", chosenClass)}
              </Field>
              <Field name="subject_id" label="Mata pelajaran" error={fieldErrors.subject_id}>
                <SelectField
                  ariaLabel="Mata pelajaran course"
                  value={chosen("subject_id", entity.record?.subject.id ?? "")}
                  onValueChange={(value) => setChoice("subject_id", value)}
                  placeholder="Pilih mata pelajaran"
                  invalid={Boolean(fieldErrors.subject_id)}
                  options={options.subjects.map((subject) => ({
                    value: subject.id,
                    label: subject.code + " - " + subject.name,
                  }))}
                />
                {hiddenSelect(
                  "subject_id",
                  chosen("subject_id", entity.record?.subject.id ?? ""),
                )}
              </Field>
              {isEditing ? (
                <Field name="status" label="Status" error={fieldErrors.status}>
                  <SelectField
                    ariaLabel="Status course"
                    value={chosen("status", entity.record?.status ?? "active")}
                    onValueChange={(value) => setChoice("status", value)}
                    placeholder="Pilih status"
                    invalid={Boolean(fieldErrors.status)}
                    options={[
                      { value: "active", label: "Aktif" },
                      { value: "inactive", label: "Nonaktif" },
                    ]}
                  />
                  {hiddenSelect("status", chosen("status", entity.record?.status ?? "active"))}
                </Field>
              ) : null}
              {!options.years.length || !options.classes.length || !options.subjects.length ? (
                <div className="space-y-2 text-sm leading-5 text-muted-foreground sm:col-span-2">
                  <p>
                    Tahun ajaran, kelas, dan mata pelajaran harus tersedia sebelum course
                    dibuat.
                  </p>
                  {onManageStructure ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onManageStructure}
                    >
                      Kelola struktur
                    </Button>
                  ) : null}
                </div>
              ) : selectedYear && availableClasses.length === 0 ? (
                <div className="space-y-2 text-sm leading-5 text-muted-foreground sm:col-span-2">
                  <p>
                    Belum ada kelas pada tahun ajaran ini. Tambahkan kelas melalui Kelola
                    struktur.
                  </p>
                  {onManageStructure ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onManageStructure}
                    >
                      Kelola struktur
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {serverError ? (
            <p
              className="rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3 py-2.5 text-sm text-brand-coral-foreground"
              role="alert"
            >
              {serverError}
            </p>
          ) : null}
        </form>

        <DialogFooter className="sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form="academic-entity-form"
            disabled={
              pending ||
              (entity.kind === "class" && !options.years.length) ||
              (entity.kind === "course" &&
                (!options.years.length ||
                  !options.classes.length ||
                  !options.subjects.length ||
                  !availableClasses.length))
            }
          >
            {pending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
            {pending ? "Menyimpan" : isEditing ? "Simpan perubahan" : "Tambah"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AcademicEntityDeleteDialog({
  entity,
  onOpenChange,
  onDeleted,
}: {
  entity: AcademicEntityDelete;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const label = entityLabels[entity.kind].singular;

  async function confirmDelete() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      switch (entity.kind) {
        case "year":
          await academicService.deleteAcademicYear(entity.id);
          break;
        case "class":
          await academicService.deleteClassGroup(entity.id);
          break;
        case "subject":
          await academicService.deleteSubject(entity.id);
          break;
        case "course":
          await academicService.deleteCourse(entity.id);
          break;
      }
      await invalidateAcademicData(queryClient);
      toast.success(entityLabels[entity.kind].heading + " berhasil dihapus.");
      onDeleted?.();
      onOpenChange(false);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Data belum dapat dihapus. Coba lagi.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeaderWithIcon
          icon={Trash2}
          tone="destructive"
          title={`Hapus ${label}?`}
          description={
            <>
              Anda akan menghapus <strong className="text-foreground">{entity.name}</strong>.
            </>
          }
        />
        <div className="space-y-3">
          <p className="text-sm leading-5 text-muted-foreground">
            Jika data ini masih dipakai oleh relasi akademik, server akan menolak penghapusan.
            Data terkait tidak akan dihapus otomatis.
          </p>
          {error ? (
            <p
              className="rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3 py-2.5 text-sm text-brand-coral-foreground"
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter className="sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={confirmDelete}
          >
            {pending ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Trash2 />
            )}
            {pending ? "Menghapus" : "Hapus"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  name,
  label,
  error,
  children,
}: {
  name: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  const errorId = name + "-error";
  const controls = Children.map(children, (child) => {
    if (!isValidElement(child) || (child.props as { type?: string }).type === "hidden") {
      return child;
    }
    const extraProps =
      child.type === SelectField
        ? {
            id: name,
            invalid: Boolean(error),
            ariaDescribedBy: error ? errorId : undefined,
          }
        : {
            id: name,
            "aria-invalid": Boolean(error),
            "aria-describedby": error ? errorId : undefined,
          };
    return cloneElement(child as ReactElement<Record<string, unknown>>, extraProps);
  });
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={name} className="text-sm font-medium">
        {label}
      </Label>
      {controls}
      {error ? (
        <p id={name + "-error"} className="text-xs leading-5 text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

async function invalidateAcademicData(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: academicKeys.structure }),
    queryClient.invalidateQueries({ queryKey: academicKeys.years }),
    queryClient.invalidateQueries({ queryKey: ["academics", "classes"] }),
    queryClient.invalidateQueries({ queryKey: academicKeys.subjects }),
    queryClient.invalidateQueries({ queryKey: academicKeys.courses }),
  ]);
}
