"use client";

import { useEffect, useState } from "react";
import {
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  FilePlus2,
  Pencil,
  Search,
  Send,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import { LearningWorkbookPanel } from "@/features/learning-workbooks/components/learning-workbook-panel";
import { MaterialAttachments } from "@/features/materials/components/material-attachments";
import { MaterialEditorDialog } from "@/features/materials/components/material-editor-dialog";
import { MATERIAL_PAGE_SIZE } from "@/features/materials/constants/material-limits";
import { useMaterials, usePublishMaterial } from "@/features/materials/hooks/use-materials";
import type { MaterialRecord } from "@/features/materials/types/material";
import type { Role } from "@/domain/identity/roles";

export function TeacherMaterialsWorkspace({ actorRole }: { actorRole: Role }) {
  const canManage = actorRole === "teacher";
  const courses = useAllCourses();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<MaterialRecord>();
  const [courseFilter, setCourseFilter] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const materials = useMaterials({
    courseId: courseFilter === "all" ? undefined : courseFilter,
    status: status === "all" ? undefined : (status as "draft" | "published"),
    search: searchQuery,
    page,
    per_page: MATERIAL_PAGE_SIZE,
  });
  const publish = usePublishMaterial();
  const total = materials.data?.meta.total ?? 0;
  const totalPages = Math.max(1, materials.data?.meta.total_pages ?? 1);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearchQuery(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  function closeEditor(open: boolean) {
    setEditorOpen(open);
    if (!open) setEditingMaterial(undefined);
  }

  function openCreate() {
    setEditingMaterial(undefined);
    setEditorOpen(true);
  }

  function openEdit(material: MaterialRecord) {
    setEditingMaterial(material);
    setEditorOpen(true);
  }

  async function publishMaterial(material: MaterialRecord) {
    try {
      await publish.mutateAsync(material.id);
      toast.success(`Materi “${material.title}” berhasil dipublikasikan.`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Materi belum dapat dipublikasikan.",
      );
    }
  }

  const courseOptions =
    courses.data?.map((course) => ({ value: course.id, label: course.name })) ?? [];

  return (
    <div className="space-y-7">
      <WorkspacePageHeader
        eyebrow="Ruang mengajar · Materi"
        title="Materi pembelajaran"
        description={
          canManage
            ? "Susun materi sebagai draft, tambahkan lampiran, lalu publikasikan untuk siswa di course terkait."
            : "Lihat materi yang tersedia di course sekolah dan status publikasinya."
        }
        actions={
          canManage ? (
            <Button
              onClick={openCreate}
              disabled={!courseOptions.length}
              className="w-full sm:w-auto"
            >
              <FilePlus2 aria-hidden="true" /> Buat materi
            </Button>
          ) : undefined
        }
      />

      {canManage ? (
        <LearningWorkbookPanel
          courses={courses.data ?? []}
          coursesPending={courses.isPending}
        />
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_minmax(220px,0.8fr)_minmax(170px,0.55fr)] sm:p-5">
          <label className="relative block">
            <span className="sr-only">Cari materi</span>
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
              placeholder="Cari judul atau ringkasan"
              className="h-10 pl-9"
            />
          </label>
          <SelectField
            value={courseFilter}
            variant="filter"
            onValueChange={(value) => {
              setCourseFilter(value);
              setPage(1);
            }}
            placeholder="Semua course"
            options={[{ value: "all", label: "Semua course" }, ...courseOptions]}
            disabled={courses.isPending || !courseOptions.length}
          />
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
            ]}
          />
        </div>

        {courses.isError ? (
          <FeedbackBox message={courses.error.message} onRetry={() => void courses.refetch()} />
        ) : null}
        {materials.isPending ? <MaterialLoading /> : null}
        {materials.isError ? (
          <FeedbackBox
            message={materials.error.message}
            onRetry={() => void materials.refetch()}
          />
        ) : null}
        {!materials.isPending && !materials.isError && materials.data?.data.length === 0 ? (
          <EmptyMaterials
            hasFilter={Boolean(searchQuery || courseFilter !== "all" || status !== "all")}
          />
        ) : null}

        {materials.data?.data.length ? (
          <ul className="grid grid-cols-1 gap-3 px-4 pb-5 sm:px-5 lg:grid-cols-2">
            {materials.data.data.map((material) => (
              <li key={material.id} className="min-w-0">
                <article className="flex h-full min-w-0 flex-col gap-4 rounded-xl border border-border p-4 transition-colors hover:bg-muted/25 sm:p-5">
                  <div className="flex min-w-0 flex-1 flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={material.status} />
                        <span className="text-xs text-muted-foreground">
                          Urutan {material.position}
                        </span>
                        {material.estimated_minutes ? (
                          <span className="text-xs text-muted-foreground">
                            · {material.estimated_minutes} menit belajar
                          </span>
                        ) : null}
                      </div>
                      <h2 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
                        {material.title}
                      </h2>
                      <p className="mt-1 text-xs font-medium text-primary">
                        {material.course_name}
                      </p>
                      {material.description ? (
                        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                          {material.description}
                        </p>
                      ) : null}
                    </div>
                    {canManage && material.status === "draft" ? (
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(material)}>
                          <Pencil aria-hidden="true" /> Ubah draft
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => void publishMaterial(material)}
                          disabled={publish.isPending}
                          aria-label={`Publikasikan ${material.title}`}
                        >
                          <Send aria-hidden="true" /> Publikasikan
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <MaterialAttachments
                    materialId={material.id}
                    attachments={material.attachments}
                  />
                  {material.status === "published" && material.published_at ? (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Dipublikasikan {formatDate(material.published_at)}
                    </p>
                  ) : null}
                </article>
              </li>
            ))}
          </ul>
        ) : null}

        {materials.data ? (
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {total
                ? `Halaman ${page} dari ${totalPages} · ${total} materi`
                : "Tidak ada hasil"}
            </p>
            <nav
              className="flex items-center justify-between gap-2 sm:justify-end"
              aria-label="Navigasi halaman materi"
            >
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || materials.isFetching}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <ChevronLeft aria-hidden="true" /> Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || materials.isFetching}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              >
                Berikutnya <ChevronRight aria-hidden="true" />
              </Button>
            </nav>
          </div>
        ) : null}
      </section>

      {editorOpen ? (
        <MaterialEditorDialog
          key={editingMaterial?.id ?? "new-material"}
          open={editorOpen}
          onOpenChange={closeEditor}
          courses={courses.data ?? []}
          material={editingMaterial}
        />
      ) : null}
    </div>
  );
}

function StatusBadge({ status }: { status: "draft" | "published" }) {
  return status === "published" ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-success-soft px-2.5 py-1 text-xs font-medium text-brand-success-foreground">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-success-foreground" />
      Dipublikasikan
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-yellow-soft px-2.5 py-1 text-xs font-medium text-brand-yellow-foreground">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-yellow-foreground" />
      Draft
    </span>
  );
}

function FeedbackBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="m-4 flex flex-col gap-3 rounded-xl border border-brand-coral-border bg-brand-coral-soft p-4 sm:m-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5">
        <CircleAlert
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-brand-coral-foreground"
        />
        <p className="text-sm leading-5 text-brand-coral-foreground" role="alert">
          {message}
        </p>
      </div>
      <Button size="sm" variant="outline" onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  );
}

function MaterialLoading() {
  return (
    <div
      role="status"
      aria-label="Memuat materi"
      className="grid grid-cols-1 gap-3 p-4 sm:p-5 lg:grid-cols-2"
    >
      <span className="sr-only">Memuat daftar materi</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-2 rounded-xl border border-border p-4 sm:p-5"
        >
          <div className="h-4 w-24 animate-pulse rounded-full bg-muted" />
          <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-full max-w-xl animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

function EmptyMaterials({ hasFilter }: { hasFilter: boolean }) {
  return (
    <div className="px-5 py-12 text-center">
      <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <BookOpenText aria-hidden="true" className="size-5" />
      </span>
      <p className="mt-3 text-sm font-semibold text-foreground">
        {hasFilter ? "Materi tidak ditemukan" : "Belum ada materi"}
      </p>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-5 text-muted-foreground">
        {hasFilter
          ? "Ubah kata kunci atau filter untuk melihat materi lain."
          : "Materi yang ditugaskan ke course akan ditampilkan di sini."}
      </p>
    </div>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(value));
}
