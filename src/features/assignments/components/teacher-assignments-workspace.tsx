"use client";

import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Inbox, PencilLine, Plus, Search, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { AssignmentEditorDialog } from "@/features/assignments/components/assignment-editor-dialog";
import { AssignmentReviewPanel } from "@/features/assignments/components/assignment-review-panel";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import {
  useAssignments,
  usePublishAssignment,
} from "@/features/assignments/hooks/use-assignments";
import type { AssignmentRecord } from "@/features/assignments/types/assignment";
import type { Role } from "@/domain/identity/roles";

const PAGE_SIZE = 20;

export function TeacherAssignmentsWorkspace({ actorRole }: { actorRole: Role }) {
  const canManage = actorRole === "teacher";
  const courses = useAllCourses();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<AssignmentRecord>();
  const [courseFilter, setCourseFilter] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<AssignmentRecord>();
  const assignments = useAssignments({
    courseId: courseFilter === "all" ? undefined : courseFilter,
    search: searchQuery,
    status: status === "all" ? undefined : (status as "draft" | "published" | "closed"),
    page,
    per_page: PAGE_SIZE,
  });
  const publish = usePublishAssignment();

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearchQuery(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const courseOptions = useMemo(
    () => courses.data?.map((course) => ({ value: course.id, label: course.name })) ?? [],
    [courses.data],
  );
  const total = assignments.data?.meta.total ?? 0;
  const totalPages = Math.max(1, assignments.data?.meta.total_pages ?? 1);

  async function publishAssignment(assignment: AssignmentRecord) {
    try {
      await publish.mutateAsync(assignment.id);
      toast.success(`Tugas “${assignment.title}” berhasil dipublikasikan.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Tugas belum dapat dipublikasikan.");
    }
  }

  function openEditor(assignment?: AssignmentRecord) {
    setEditing(assignment);
    setEditorOpen(true);
  }

  return (
    <div className="space-y-7">
      <WorkspacePageHeader
        eyebrow="Ruang mengajar · Tugas"
        title="Tugas"
        description={
          canManage
            ? "Susun tugas, tinjau jawaban siswa, lalu berikan nilai atau arahan revisi."
            : "Tinjau tugas dan status publikasinya pada course sekolah."
        }
        actions={
          canManage ? (
            <Button
              onClick={() => openEditor()}
              disabled={!courseOptions.length}
              className="w-full sm:w-auto"
            >
              <Plus aria-hidden="true" /> Buat tugas
            </Button>
          ) : undefined
        }
      />

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 sm:items-end xl:grid-cols-[minmax(240px,1fr)_minmax(220px,0.8fr)_minmax(170px,0.55fr)] sm:p-5">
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
                setReviewing(undefined);
              }}
              placeholder="Semua course"
              options={[{ value: "all", label: "Semua course" }, ...courseOptions]}
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:w-full">
            <span>Status</span>
            <SelectField
              value={status}
              variant="filter"
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
              placeholder="Semua status"
              options={[
                { value: "all", label: "Semua status" },
                { value: "draft", label: "Draft" },
                { value: "published", label: "Dipublikasikan" },
                { value: "closed", label: "Ditutup" },
              ]}
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Daftar tugas</h2>
            <p className="mt-1 text-xs text-muted-foreground">{total} tugas ditemukan</p>
          </div>
          {courses.isLoading ? (
            <span className="text-xs text-muted-foreground">Memuat course…</span>
          ) : null}
        </div>

        {assignments.isLoading ? <LoadingCards /> : null}
        {courses.isError ? (
          <InlineError
            label="Daftar course belum dapat dimuat."
            onRetry={() => void courses.refetch()}
          />
        ) : null}
        {assignments.isError ? (
          <InlineError
            label="Tugas belum dapat dimuat."
            onRetry={() => void assignments.refetch()}
          />
        ) : null}
        {!assignments.isLoading &&
        !assignments.isError &&
        assignments.data?.data.length === 0 ? (
          <div className="mx-4 mb-4 rounded-xl border border-dashed border-border px-5 py-10 text-center sm:mx-5">
            <ClipboardList
              aria-hidden="true"
              className="mx-auto size-8 text-muted-foreground/60"
            />
            <h3 className="mt-3 text-sm font-semibold">Belum ada tugas</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Ubah pencarian atau filter, atau buat draft tugas baru.
            </p>
          </div>
        ) : null}

        {assignments.data?.data.length ? (
          <div className="divide-y divide-border border-t border-border">
            {assignments.data.data.map((assignment) => (
              <article
                key={assignment.id}
                className="px-4 py-5 transition-colors hover:bg-muted/35 sm:px-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={statusClass(assignment.status)}>
                        {statusLabel(assignment.status)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {assignment.course_name || "Course"}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-semibold tracking-tight text-foreground">
                      {assignment.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                      {assignment.instructions}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                    <span className="text-sm font-semibold text-foreground">
                      {formatScore(assignment.max_score)} poin
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Batas {formatWib(assignment.due_at)}
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {canManage && assignment.status === "draft" ? (
                    <Button variant="outline" size="sm" onClick={() => openEditor(assignment)}>
                      <PencilLine aria-hidden="true" /> Edit draft
                    </Button>
                  ) : null}
                  {canManage && assignment.status === "draft" ? (
                    <Button
                      size="sm"
                      disabled={publish.isPending}
                      onClick={() => void publishAssignment(assignment)}
                    >
                      <Send aria-hidden="true" /> Publikasikan
                    </Button>
                  ) : null}
                  {canManage ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setReviewing(assignment)}
                    >
                      <Inbox aria-hidden="true" /> Lihat pengumpulan
                    </Button>
                  ) : null}
                </div>
              </article>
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
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      {editorOpen ? (
        <AssignmentEditorDialog
          open
          onOpenChange={setEditorOpen}
          courses={courses.data ?? []}
          assignment={editing}
        />
      ) : null}
      {reviewing ? (
        <AssignmentReviewPanel assignment={reviewing} onClose={() => setReviewing(undefined)} />
      ) : null}
    </div>
  );
}

export function AssignmentStatusBadge({ status }: { status: AssignmentRecord["status"] }) {
  return <span className={statusClass(status)}>{statusLabel(status)}</span>;
}

function statusClass(status: AssignmentRecord["status"]): string {
  if (status === "published")
    return "inline-flex rounded-full border border-primary/20 bg-brand-success-soft px-2.5 py-1 text-[11px] font-semibold text-brand-success-foreground";
  if (status === "draft")
    return "inline-flex rounded-full border border-accent/35 bg-brand-yellow-soft px-2.5 py-1 text-[11px] font-semibold text-brand-yellow-foreground";
  return "inline-flex rounded-full border border-border bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground";
}

function statusLabel(status: AssignmentRecord["status"]): string {
  return status === "draft" ? "Draft" : status === "published" ? "Dipublikasikan" : "Ditutup";
}

export function formatWib(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Tanggal belum tersedia";
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date) + " WIB"
  );
}

function formatScore(value: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value);
}

function InlineError({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div className="mx-4 mb-4 flex flex-col gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 sm:mx-5 sm:flex-row sm:items-center sm:justify-between">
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
    <div
      className="space-y-3 border-t border-border p-4 sm:p-5"
      aria-label="Memuat tugas"
      aria-busy="true"
    >
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-28 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
