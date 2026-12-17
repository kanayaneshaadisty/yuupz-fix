"use client";

import { useEffect, useState } from "react";
import {
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableActionButton,
  TableActionHeader,
  TableActionsCell,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAcademicStructure, useCourses } from "@/features/academics/hooks/use-academics";
import {
  AcademicEntityDeleteDialog,
  AcademicEntityEditorDialog,
  type AcademicEntityDelete,
  type AcademicEntityEditor,
} from "@/features/academics/components/academic-management-dialogs";

export function CourseDirectory({ onManageStructure }: { onManageStructure: () => void }) {
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<AcademicEntityEditor | null>(null);
  const [deletion, setDeletion] = useState<AcademicEntityDelete | null>(null);
  const structure = useAcademicStructure();
  const courses = useCourses({ page, per_page: 20, search: searchQuery });
  const total = courses.data?.meta.total ?? 0;
  const totalPages = Math.max(1, courses.data?.meta.total_pages ?? 1);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearchQuery(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-4 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold tracking-[-0.02em]">Course sekolah</h2>
              <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
                {courses.isPending ? "…" : total}
              </span>
            </div>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Course menghubungkan tahun ajaran, kelas, mata pelajaran, guru, dan siswa.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="relative block sm:w-72">
              <span className="sr-only">Cari nama course, mata pelajaran, atau kode</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                className="h-10 pl-9"
                type="search"
                value={search}
                placeholder="Cari course atau mata pelajaran"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <Button onClick={() => setEditor({ kind: "course" })}>
              <Plus aria-hidden="true" />
              Tambah course
            </Button>
          </div>
        </div>

        {courses.isPending ? (
          <div role="status" aria-label="Memuat course" className="space-y-3 p-5">
            <span className="sr-only">Memuat course</span>
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} aria-hidden="true" className="flex gap-4 py-3">
                <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
                <div className="h-4 w-1/5 animate-pulse rounded bg-muted" />
                <div className="h-4 w-1/6 animate-pulse rounded bg-muted" />
                <div className="ml-auto h-4 w-1/6 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : courses.isError ? (
          <div className="m-4 flex flex-col gap-3 rounded-xl border border-brand-coral-border bg-brand-coral-soft p-4 sm:m-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-brand-coral-foreground"
              />
              <p className="text-sm leading-5 text-brand-coral-foreground" role="alert">
                {courses.error.message}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => void courses.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : courses.data?.data.length ? (
          <Table>
            <TableCaption className="sr-only">Daftar course sekolah</TableCaption>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="min-w-56 pl-4 sm:pl-5">Course</TableHead>
                <TableHead className="min-w-44">Mata pelajaran</TableHead>
                <TableHead>Kelas</TableHead>
                <TableHead>Tahun ajaran</TableHead>
                <TableHead>Status</TableHead>
                <TableActionHeader />
              </TableRow>
            </TableHeader>
            <TableBody>
              {courses.data.data.map((course) => (
                <TableRow key={course.id}>
                  <TableCell className="pl-4 sm:pl-5">
                    <p className="font-semibold text-foreground">{course.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Kelas {course.class_group.grade_level}
                    </p>
                  </TableCell>
                  <TableCell>
                    <span className="font-medium text-foreground">{course.subject.name}</span>
                    <span className="ml-2 font-mono text-xs text-muted-foreground">
                      {course.subject.code}
                    </span>
                  </TableCell>
                  <TableCell>{course.class_group.name}</TableCell>
                  <TableCell>{course.academic_year.name}</TableCell>
                  <TableCell>
                    <span
                      className={
                        course.status === "active"
                          ? "inline-flex items-center gap-1.5 rounded-full bg-brand-success-soft px-2.5 py-1 text-xs font-medium text-brand-success-foreground"
                          : "inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground"
                      }
                    >
                      <span
                        className={
                          course.status === "active"
                            ? "size-1.5 rounded-full bg-brand-success-foreground"
                            : "size-1.5 rounded-full bg-muted-foreground"
                        }
                      />
                      {course.status === "active" ? "Aktif" : "Nonaktif"}
                    </span>
                  </TableCell>
                  <TableActionsCell>
                    <TableActionButton
                      label={"Edit " + course.name}
                      onClick={() => setEditor({ kind: "course", record: course })}
                    >
                      <Pencil aria-hidden="true" />
                    </TableActionButton>
                    <TableActionButton
                      label={"Hapus " + course.name}
                      tone="destructive"
                      onClick={() =>
                        setDeletion({ kind: "course", id: course.id, name: course.name })
                      }
                    >
                      <Trash2 aria-hidden="true" />
                    </TableActionButton>
                  </TableActionsCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="px-5 py-12 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <BookOpenText aria-hidden="true" className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-foreground">
              {searchQuery ? "Course tidak ditemukan" : "Belum ada course"}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-5 text-muted-foreground">
              {searchQuery
                ? "Ubah kata kunci untuk mencari course lain."
                : "Buat course setelah tahun ajaran, kelas, dan mata pelajaran tersedia."}
            </p>
          </div>
        )}

        {courses.data ? (
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {total
                ? `Halaman ${page} dari ${totalPages} · ${total} course`
                : "Tidak ada hasil"}
            </p>
            <nav
              className="flex items-center justify-between gap-2 sm:justify-end"
              aria-label="Navigasi halaman course"
            >
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || courses.isFetching}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <ChevronLeft aria-hidden="true" />
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || courses.isFetching}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              >
                Berikutnya
                <ChevronRight aria-hidden="true" />
              </Button>
            </nav>
          </div>
        ) : null}
      </section>
      {editor ? (
        <AcademicEntityEditorDialog
          entity={editor}
          options={{
            years: structure.years.data ?? [],
            classes: structure.classes.data ?? [],
            subjects: structure.subjects.data ?? [],
          }}
          onManageStructure={() => {
            setEditor(null);
            onManageStructure();
          }}
          onOpenChange={(open) => {
            if (!open) setEditor(null);
          }}
        />
      ) : null}
      {deletion ? (
        <AcademicEntityDeleteDialog
          entity={deletion}
          onDeleted={() => {
            if (page > 1 && courses.data?.data.length === 1) {
              setPage((current) => Math.max(1, current - 1));
            }
          }}
          onOpenChange={(open) => {
            if (!open) setDeletion(null);
          }}
        />
      ) : null}
    </>
  );
}
