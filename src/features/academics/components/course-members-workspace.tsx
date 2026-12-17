"use client";

import { useState } from "react";
import { CircleAlert, RotateCcw, Search, UserRoundCheck, UsersRound } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import {
  useAllCourses,
  useAssignCourseMembers,
  useCourseMembers,
  useEligibleMembers,
} from "@/features/academics/hooks/use-academics";
import type { EligibleMember } from "@/features/academics/types/academic";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

export function CourseMembersWorkspace({ canAssignStudents }: { canAssignStudents: boolean }) {
  const coursesQuery = useAllCourses();
  const [courseId, setCourseId] = useState("");
  const [teacherSearch, setTeacherSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [teacherPage, setTeacherPage] = useState(1);
  const [studentPage, setStudentPage] = useState(1);
  const [draft, setDraft] = useState<{
    courseId: string;
    teacherIds?: string[];
    studentIds?: string[];
  }>({ courseId: "" });
  const teacherSearchQuery = useDebouncedValue(teacherSearch.trim(), 250);
  const studentSearchQuery = useDebouncedValue(studentSearch.trim(), 250);
  const members = useCourseMembers(courseId, Boolean(courseId));
  const teachers = useEligibleMembers(
    courseId,
    { type: "teachers", page: teacherPage, per_page: 20, search: teacherSearchQuery },
    Boolean(courseId),
  );
  const students = useEligibleMembers(
    courseId,
    { type: "students", page: studentPage, per_page: 20, search: studentSearchQuery },
    Boolean(courseId) && canAssignStudents,
  );
  const assignments = useAssignCourseMembers(courseId);

  const teacherIds =
    draft.courseId === courseId && draft.teacherIds !== undefined
      ? draft.teacherIds
      : (members.data?.teachers.map((user) => user.id) ?? []);
  const studentIds =
    draft.courseId === courseId && draft.studentIds !== undefined
      ? draft.studentIds
      : (members.data?.students.map((user) => user.id) ?? []);

  function setTeacherIds(ids: string[]) {
    setDraft((current) => ({
      ...current,
      courseId,
      teacherIds: ids,
    }));
  }

  function setStudentIds(ids: string[]) {
    setDraft((current) => ({
      ...current,
      courseId,
      studentIds: ids,
    }));
  }

  function changeCourse(value: string) {
    setCourseId(value);
    setDraft({ courseId: value });
    setTeacherSearch("");
    setStudentSearch("");
    setTeacherPage(1);
    setStudentPage(1);
  }

  function saveTeachers() {
    assignments.teachers.mutate(teacherIds, {
      onSuccess: () => toast.success("Guru pengelola course berhasil diperbarui."),
    });
  }

  function saveStudents() {
    assignments.students.mutate(studentIds, {
      onSuccess: () => toast.success("Peserta course berhasil diperbarui."),
    });
  }

  const allCourses = coursesQuery.data ?? [];
  const selectedCourse = allCourses.find((course) => course.id === courseId);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold text-foreground">Guru dan siswa course</p>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
          Tetapkan guru pengelola dan siswa peserta sebelum materi, tugas, atau evaluasi
          dibagikan. Perubahan menggantikan daftar anggota sebelumnya.
        </p>
      </div>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <label
          htmlFor="membership-course"
          className="block text-sm font-medium text-foreground"
        >
          Pilih course
        </label>
        <SelectField
          id="membership-course"
          value={courseId}
          onValueChange={changeCourse}
          placeholder="Pilih course untuk mengelola anggota"
          disabled={coursesQuery.isPending || allCourses.length === 0}
          options={allCourses.map((course) => ({
            value: course.id,
            label: `${course.name} · ${course.class_group.name} · ${course.academic_year.name}`,
          }))}
        />
        {coursesQuery.isPending ? (
          <p className="mt-2 text-xs text-muted-foreground" role="status">
            Memuat course…
          </p>
        ) : null}
        {coursesQuery.error ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3.5 py-3">
            <p
              className="flex items-center gap-2 text-sm text-brand-coral-foreground"
              role="alert"
            >
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              {coursesQuery.error.message}
            </p>
            <Button size="sm" variant="outline" onClick={() => void coursesQuery.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : null}
        {!coursesQuery.isPending && !coursesQuery.error && allCourses.length === 0 ? (
          <p className="mt-3 text-sm leading-5 text-muted-foreground">
            Belum ada course untuk diberi anggota. Buat course terlebih dahulu.
          </p>
        ) : null}
        {selectedCourse ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <span className="text-xs font-medium text-muted-foreground">Course terpilih</span>
            <span className="rounded-md bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
              {selectedCourse.subject.code}
            </span>
            <span className="text-sm font-semibold text-foreground">{selectedCourse.name}</span>
          </div>
        ) : null}
      </section>

      {!courseId ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-12 text-center">
          <UsersRound aria-hidden="true" className="mx-auto size-6 text-muted-foreground" />
          <p className="mt-3 text-sm font-semibold text-foreground">
            Pilih course terlebih dahulu
          </p>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-5 text-muted-foreground">
            Daftar guru dan peserta akan tampil setelah course dipilih.
          </p>
        </div>
      ) : members.isPending ? (
        <div
          className="grid gap-4 xl:grid-cols-2"
          role="status"
          aria-label="Memuat anggota course"
        >
          <span className="sr-only">Memuat anggota course</span>
          <div
            aria-hidden="true"
            className="h-80 animate-pulse rounded-2xl border border-border bg-card"
          />
          {canAssignStudents ? (
            <div
              aria-hidden="true"
              className="h-80 animate-pulse rounded-2xl border border-border bg-card"
            />
          ) : null}
        </div>
      ) : members.isError ? (
        <div className="flex flex-col gap-3 rounded-xl border border-brand-coral-border bg-brand-coral-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <p
            className="flex items-start gap-2.5 text-sm leading-5 text-brand-coral-foreground"
            role="alert"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {members.error.message}
          </p>
          <Button size="sm" variant="outline" onClick={() => void members.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <MemberAssignmentPanel
            title="Guru pengelola"
            description="Pilih guru aktif yang akan mengelola course."
            candidateUsers={teachers.data?.data ?? []}
            assignedUsers={members.data?.teachers ?? []}
            selectedIds={teacherIds}
            setSelectedIds={setTeacherIds}
            search={teacherSearch}
            setSearch={(value) => {
              setTeacherSearch(value);
              setTeacherPage(1);
            }}
            page={teacherPage}
            totalPages={teachers.data?.meta.total_pages ?? 1}
            onPageChange={setTeacherPage}
            loading={teachers.isPending}
            error={teachers.error?.message}
            savePending={assignments.teachers.isPending}
            saveError={assignments.teachers.error?.message}
            onRetry={() => void teachers.refetch()}
            onSave={saveTeachers}
          />
          {canAssignStudents ? (
            <MemberAssignmentPanel
              title="Siswa peserta"
              description="Pilih siswa aktif yang terdaftar pada kelas course ini."
              candidateUsers={students.data?.data ?? []}
              assignedUsers={members.data?.students ?? []}
              selectedIds={studentIds}
              setSelectedIds={setStudentIds}
              search={studentSearch}
              setSearch={(value) => {
                setStudentSearch(value);
                setStudentPage(1);
              }}
              page={studentPage}
              totalPages={students.data?.meta.total_pages ?? 1}
              onPageChange={setStudentPage}
              loading={students.isPending}
              error={students.error?.message}
              savePending={assignments.students.isPending}
              saveError={assignments.students.error?.message}
              onRetry={() => void students.refetch()}
              onSave={saveStudents}
            />
          ) : (
            <section className="rounded-2xl border border-border bg-card p-5">
              <p className="text-sm font-semibold text-foreground">Penetapan siswa</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Penetapan peserta course dikelola oleh Admin.
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function MemberAssignmentPanel({
  title,
  description,
  candidateUsers,
  assignedUsers,
  selectedIds,
  setSelectedIds,
  search,
  setSearch,
  page,
  totalPages,
  onPageChange,
  loading,
  error,
  savePending,
  saveError,
  onRetry,
  onSave,
}: {
  title: string;
  description: string;
  candidateUsers: EligibleMember[];
  assignedUsers: EligibleMember[];
  selectedIds: string[];
  setSelectedIds: (ids: string[]) => void;
  search: string;
  setSearch: (value: string) => void;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  loading: boolean;
  error?: string;
  savePending: boolean;
  saveError?: string;
  onRetry: () => void;
  onSave: () => void;
}) {
  const membersById = new Map<string, EligibleMember>();
  for (const user of assignedUsers) membersById.set(user.id, user);
  for (const user of candidateUsers) membersById.set(user.id, user);
  const options = [...membersById.values()].filter((user) => {
    if (!search.trim()) return true;
    const query = search.trim().toLocaleLowerCase();
    return (
      user.full_name.toLocaleLowerCase().includes(query) ||
      user.identifier.toLocaleLowerCase().includes(query)
    );
  });

  function toggleUser(id: string, checked: boolean) {
    setSelectedIds(
      checked
        ? [...new Set([...selectedIds, id])]
        : selectedIds.filter((selected) => selected !== id),
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
          {selectedIds.length} dipilih
        </span>
      </div>

      {assignedUsers.length ? (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Anggota saat ini</p>
          <ul className="flex flex-wrap gap-2">
            {assignedUsers.map((user) => (
              <li
                key={user.id}
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              >
                <span className="font-semibold text-foreground">{user.full_name}</span>
                {user.status === "inactive" ? (
                  <span className="ml-2 text-destructive">Nonaktif</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <label className="relative mt-4 block">
        <span className="sr-only">Cari {title.toLocaleLowerCase()}</span>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          className="h-10 pl-9"
          type="search"
          value={search}
          placeholder={`Cari ${title.toLocaleLowerCase()}`}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>

      <div
        className="mt-3 max-h-80 space-y-1 overflow-y-auto rounded-xl border border-border p-1"
        aria-label={`Pilihan ${title}`}
      >
        {loading ? (
          <div className="space-y-2 p-3" role="status">
            <span className="sr-only">Memuat pilihan anggota</span>
            <div aria-hidden="true" className="h-10 animate-pulse rounded-lg bg-muted" />
            <div aria-hidden="true" className="h-10 animate-pulse rounded-lg bg-muted" />
            <div aria-hidden="true" className="h-10 animate-pulse rounded-lg bg-muted" />
          </div>
        ) : error ? (
          <div className="p-4">
            <p
              className="flex items-start gap-2 text-sm leading-5 text-brand-coral-foreground"
              role="alert"
            >
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {error}
            </p>
            <Button className="mt-3" size="sm" variant="outline" onClick={onRetry}>
              <RotateCcw aria-hidden="true" />
              Coba lagi
            </Button>
          </div>
        ) : options.length ? (
          options.map((user) => {
            const checked = selectedIds.includes(user.id);
            return (
              <label
                key={user.id}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-muted/70"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => toggleUser(user.id, event.target.checked)}
                  className="size-4 accent-primary"
                  aria-label={`${checked ? "Lepas" : "Tetapkan"} ${user.full_name} sebagai anggota ${title.toLocaleLowerCase()}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {user.full_name}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {user.identifier}
                  </span>
                </span>
                {assignedUsers.some((assigned) => assigned.id === user.id) ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-brand-success-foreground">
                    <UserRoundCheck aria-hidden="true" className="size-3.5" />
                    Terpasang
                  </span>
                ) : null}
              </label>
            );
          })
        ) : (
          <p className="px-4 py-8 text-center text-sm leading-5 text-muted-foreground">
            {search
              ? "Tidak ada pengguna yang cocok."
              : "Belum ada pengguna aktif yang tersedia."}
          </p>
        )}
      </div>

      {!loading && !error && totalPages > 1 ? (
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Halaman {page} dari {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Halaman sebelumnya"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              ‹
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              aria-label="Halaman berikutnya"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              ›
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-4 space-y-3 border-t border-border pt-4">
        {selectedIds.length === 0 ? (
          <p className="text-xs leading-5 text-brand-yellow-foreground">
            Pilih setidaknya satu pengguna; course harus memiliki minimal satu anggota pada
            daftar ini.
          </p>
        ) : null}
        {saveError ? (
          <p
            className="flex gap-2 rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3.5 py-3 text-sm leading-5 text-brand-coral-foreground"
            role="alert"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {saveError}
          </p>
        ) : null}
        <Button
          type="button"
          disabled={savePending || selectedIds.length === 0 || Boolean(error)}
          onClick={onSave}
        >
          {savePending ? "Menyimpan…" : `Simpan ${title.toLocaleLowerCase()}`}
        </Button>
      </div>
    </section>
  );
}
