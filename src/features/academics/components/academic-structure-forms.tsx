"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { isValid, parseISO } from "date-fns";
import { LoaderCircle, School2 } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/date-picker-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import {
  useAcademicStructure,
  useCreateAcademicYear,
  useCreateClassGroup,
  useCreateCourse,
  useCreateSubject,
} from "@/features/academics/hooks/use-academics";
import {
  createAcademicYearSchema,
  createClassGroupSchema,
  createCourseSchema,
  createSubjectSchema,
} from "@/features/academics/schemas/academic-schemas";

export function AcademicStructureForms() {
  const structure = useAcademicStructure();
  const isLoading =
    structure.years.isPending || structure.classes.isPending || structure.subjects.isPending;
  const loadError =
    structure.years.error ?? structure.classes.error ?? structure.subjects.error;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold text-foreground">Struktur akademik</p>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
          Siapkan tahun ajaran, kelas, dan mata pelajaran sebelum membentuk course. Relasi data
          diperiksa kembali oleh server saat disimpan.
        </p>
      </div>

      {loadError ? (
        <div className="flex flex-col gap-3 rounded-xl border border-brand-coral-border bg-brand-coral-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-brand-coral-foreground" role="alert">
            Data pilihan belum dapat dimuat: {loadError.message}
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void structure.years.refetch();
              void structure.classes.refetch();
              void structure.subjects.refetch();
            }}
          >
            Coba lagi
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <div
          className="grid gap-4 xl:grid-cols-2"
          role="status"
          aria-label="Memuat struktur akademik"
        >
          <span className="sr-only">Memuat pilihan struktur akademik</span>
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-64 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <AcademicYearForm />
          <ClassGroupForm years={structure.years.data ?? []} />
          <SubjectForm />
          <CourseForm
            years={structure.years.data ?? []}
            classes={structure.classes.data ?? []}
            subjects={structure.subjects.data ?? []}
          />
        </div>
      )}
    </div>
  );
}

function AcademicYearForm() {
  const mutation = useCreateAcademicYear();
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createAcademicYearSchema),
    defaultValues: { name: "", starts_on: "", ends_on: "", status: "active" as const },
  });
  const startsOnValue = useWatch({ control, name: "starts_on" });
  const parsedStartsOn = startsOnValue ? parseISO(startsOnValue) : undefined;
  const startsOnDate = parsedStartsOn && isValid(parsedStartsOn) ? parsedStartsOn : undefined;

  const submit = handleSubmit((values) => {
    mutation.mutate(values, {
      onSuccess: (year) => {
        toast.success(`Tahun ajaran ${year.name} berhasil dibuat.`);
        reset({ name: "", starts_on: "", ends_on: "", status: "active" });
      },
    });
  });

  return (
    <FormPanel
      title="Tahun ajaran"
      description="Atur rentang waktu yang menjadi induk kelas dan course."
      pending={mutation.isPending}
      error={mutation.error?.message}
      submitLabel="Simpan tahun ajaran"
      onSubmit={submit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="academic-year-name" label="Nama tahun ajaran" error={errors.name?.message}>
          <Input id="academic-year-name" placeholder="2026/2027" {...register("name")} />
        </Field>
        <Field id="academic-year-status" label="Status" error={errors.status?.message}>
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <SelectField
                id="academic-year-status"
                value={field.value}
                onValueChange={field.onChange}
                placeholder="Pilih status"
                invalid={Boolean(errors.status)}
                options={[
                  { value: "active", label: "Aktif" },
                  { value: "inactive", label: "Nonaktif" },
                ]}
              />
            )}
          />
        </Field>
        <Field id="academic-year-start" label="Tanggal mulai" error={errors.starts_on?.message}>
          <Controller
            control={control}
            name="starts_on"
            render={({ field }) => (
              <DatePickerField
                id="academic-year-start"
                value={field.value}
                onValueChange={field.onChange}
                placeholder="Pilih tanggal mulai"
                invalid={Boolean(errors.starts_on)}
              />
            )}
          />
        </Field>
        <Field id="academic-year-end" label="Tanggal akhir" error={errors.ends_on?.message}>
          <Controller
            control={control}
            name="ends_on"
            render={({ field }) => (
              <DatePickerField
                id="academic-year-end"
                value={field.value}
                onValueChange={field.onChange}
                placeholder="Pilih tanggal akhir"
                minDate={startsOnDate}
                invalid={Boolean(errors.ends_on)}
              />
            )}
          />
        </Field>
      </div>
    </FormPanel>
  );
}

function ClassGroupForm({ years }: { years: { id: string; name: string }[] }) {
  const mutation = useCreateClassGroup();
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createClassGroupSchema),
    defaultValues: { academic_year_id: "", name: "", grade_level: 10 },
  });

  const submit = handleSubmit((values) => {
    mutation.mutate(values, {
      onSuccess: (group) => {
        toast.success(`Kelas ${group.name} berhasil dibuat.`);
        reset({ academic_year_id: "", name: "", grade_level: 10 });
      },
    });
  });

  return (
    <FormPanel
      title="Kelas"
      description="Kelompokkan siswa menurut tahun ajaran dan tingkat kelas."
      pending={mutation.isPending}
      error={mutation.error?.message}
      submitLabel="Simpan kelas"
      onSubmit={submit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="class-year" label="Tahun ajaran" error={errors.academic_year_id?.message}>
          <Controller
            control={control}
            name="academic_year_id"
            render={({ field }) => (
              <SelectField
                id="class-year"
                value={field.value}
                onValueChange={field.onChange}
                placeholder="Pilih tahun ajaran"
                invalid={Boolean(errors.academic_year_id)}
                options={years.map((year) => ({ value: year.id, label: year.name }))}
              />
            )}
          />
        </Field>
        <Field id="class-name" label="Nama kelas" error={errors.name?.message}>
          <Input id="class-name" placeholder="XII RPL 1" {...register("name")} />
        </Field>
        <Field id="class-grade" label="Tingkat kelas" error={errors.grade_level?.message}>
          <Input
            id="class-grade"
            type="number"
            min={1}
            max={12}
            {...register("grade_level", { valueAsNumber: true })}
          />
        </Field>
        {!years.length ? (
          <p className="self-center text-xs leading-5 text-muted-foreground sm:col-span-2">
            Buat tahun ajaran terlebih dahulu sebelum menambahkan kelas.
          </p>
        ) : null}
      </div>
    </FormPanel>
  );
}

function SubjectForm() {
  const mutation = useCreateSubject();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createSubjectSchema),
    defaultValues: { code: "", name: "" },
  });

  const submit = handleSubmit((values) => {
    mutation.mutate(values, {
      onSuccess: (subject) => {
        toast.success(`Mata pelajaran ${subject.name} berhasil dibuat.`);
        reset({ code: "", name: "" });
      },
    });
  });

  return (
    <FormPanel
      title="Mata pelajaran"
      description="Daftarkan mata pelajaran dan kode yang dikenali sekolah."
      pending={mutation.isPending}
      error={mutation.error?.message}
      submitLabel="Simpan mata pelajaran"
      onSubmit={submit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="subject-code" label="Kode" error={errors.code?.message}>
          <Input
            id="subject-code"
            placeholder="MTK"
            autoCapitalize="characters"
            {...register("code")}
          />
        </Field>
        <Field id="subject-name" label="Nama mata pelajaran" error={errors.name?.message}>
          <Input id="subject-name" placeholder="Matematika Terapan" {...register("name")} />
        </Field>
      </div>
    </FormPanel>
  );
}

function CourseForm({
  years,
  classes,
  subjects,
}: {
  years: { id: string; name: string }[];
  classes: { id: string; name: string; academic_year_id: string }[];
  subjects: { id: string; code: string; name: string }[];
}) {
  const mutation = useCreateCourse();
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createCourseSchema),
    defaultValues: { academic_year_id: "", class_group_id: "", subject_id: "", name: "" },
  });
  const selectedYear = useWatch({ control, name: "academic_year_id" });
  const availableClasses = classes.filter((group) => group.academic_year_id === selectedYear);

  const submit = handleSubmit((values) => {
    mutation.mutate(values, {
      onSuccess: (course) => {
        toast.success(`Course ${course.name} berhasil dibuat.`);
        reset({ academic_year_id: "", class_group_id: "", subject_id: "", name: "" });
      },
    });
  });

  const ready = years.length > 0 && classes.length > 0 && subjects.length > 0;

  return (
    <FormPanel
      title="Course"
      description="Hubungkan satu kelas dan satu mata pelajaran pada tahun ajaran yang sama."
      pending={mutation.isPending}
      error={mutation.error?.message}
      submitLabel="Simpan course"
      disabled={!ready}
      onSubmit={submit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="course-name" label="Nama course" error={errors.name?.message}>
          <Input id="course-name" placeholder="Matematika · XII RPL 1" {...register("name")} />
        </Field>
        <Field id="course-year" label="Tahun ajaran" error={errors.academic_year_id?.message}>
          <Controller
            control={control}
            name="academic_year_id"
            render={({ field }) => (
              <SelectField
                id="course-year"
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value);
                  setValue("class_group_id", "", { shouldValidate: true });
                }}
                placeholder="Pilih tahun ajaran"
                invalid={Boolean(errors.academic_year_id)}
                options={years.map((year) => ({ value: year.id, label: year.name }))}
              />
            )}
          />
        </Field>
        <Field id="course-class" label="Kelas" error={errors.class_group_id?.message}>
          <Controller
            control={control}
            name="class_group_id"
            render={({ field }) => (
              <SelectField
                id="course-class"
                value={field.value}
                onValueChange={field.onChange}
                placeholder="Pilih kelas"
                disabled={!selectedYear}
                invalid={Boolean(errors.class_group_id)}
                options={availableClasses.map((group) => ({
                  value: group.id,
                  label: group.name,
                }))}
              />
            )}
          />
        </Field>
        <Field id="course-subject" label="Mata pelajaran" error={errors.subject_id?.message}>
          <Controller
            control={control}
            name="subject_id"
            render={({ field }) => (
              <SelectField
                id="course-subject"
                value={field.value}
                onValueChange={field.onChange}
                placeholder="Pilih mata pelajaran"
                invalid={Boolean(errors.subject_id)}
                options={subjects.map((subject) => ({
                  value: subject.id,
                  label: `${subject.code} — ${subject.name}`,
                }))}
              />
            )}
          />
        </Field>
        {!ready ? (
          <p className="text-xs leading-5 text-muted-foreground sm:col-span-2">
            Lengkapi tahun ajaran, kelas, dan mata pelajaran sebelum membuat course.
          </p>
        ) : null}
      </div>
    </FormPanel>
  );
}

function FormPanel({
  title,
  description,
  pending,
  error,
  submitLabel,
  disabled = false,
  onSubmit,
  children,
}: {
  title: string;
  description: string;
  pending: boolean;
  error?: string;
  submitLabel: string;
  disabled?: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="rounded-2xl border border-border bg-card p-4 sm:p-5"
    >
      <div className="mb-4 flex items-start gap-3 border-b border-border pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
          <School2 aria-hidden="true" className="size-[18px]" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="space-y-4">
        {children}
        {error ? (
          <p
            className="rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3.5 py-3 text-sm leading-5 text-brand-coral-foreground"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={pending || disabled} className="w-full sm:w-auto">
          {pending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          {pending ? "Menyimpan…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {error ? <p className="text-xs leading-5 text-destructive">{error}</p> : null}
    </div>
  );
}
