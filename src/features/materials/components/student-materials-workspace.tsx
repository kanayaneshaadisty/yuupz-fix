"use client";

import { useEffect, useState } from "react";
import {
  BookOpenText,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Search,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import { MaterialAttachments } from "@/features/materials/components/material-attachments";
import { MaterialContentView } from "@/features/materials/components/material-content-view";
import { MATERIAL_PAGE_SIZE } from "@/features/materials/constants/material-limits";
import { useCompleteMaterial, useMaterials } from "@/features/materials/hooks/use-materials";
import type { MaterialRecord } from "@/features/materials/types/material";

export function StudentMaterialsWorkspace() {
  const courses = useAllCourses();
  const [courseFilter, setCourseFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const materials = useMaterials({
    courseId: courseFilter === "all" ? undefined : courseFilter,
    search: searchQuery,
    status: "published",
    page,
    per_page: MATERIAL_PAGE_SIZE,
  });
  const complete = useCompleteMaterial();
  const total = materials.data?.meta.total ?? 0;
  const totalPages = Math.max(1, materials.data?.meta.total_pages ?? 1);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearchQuery(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  async function markComplete(material: MaterialRecord) {
    try {
      await complete.mutateAsync(material.id);
      toast.success("Progress materi berhasil disimpan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Progress belum dapat disimpan.");
    }
  }

  return (
    <div className="space-y-7">
      <WorkspacePageHeader
        eyebrow="Ruang belajar · Materi"
        title="Materi pembelajaran"
        description="Buka materi dari course yang kamu ikuti, pelajari kontennya, lalu tandai selesai untuk menyimpan progress."
      />

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[minmax(240px,1fr)_minmax(220px,0.8fr)] sm:p-5">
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
            options={[
              { value: "all", label: "Semua course" },
              ...(courses.data?.map((course) => ({ value: course.id, label: course.name })) ??
                []),
            ]}
            disabled={courses.isPending || !courses.data?.length}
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
          <EmptyMaterials hasFilter={Boolean(searchQuery || courseFilter !== "all")} />
        ) : null}

        {materials.data?.data.length ? (
          <ul className="divide-y divide-border">
            {materials.data.data.map((material) => (
              <li key={material.id}>
                <MaterialItem
                  material={material}
                  pending={complete.isPending && complete.variables === material.id}
                  onComplete={() => void markComplete(material)}
                />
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
    </div>
  );
}

function MaterialItem({
  material,
  pending,
  onComplete,
}: {
  material: MaterialRecord;
  pending: boolean;
  onComplete: () => void;
}) {
  const completedAt = material.completed_at;

  return (
    <article className="p-4 sm:p-5">
      <details className="group/material">
        <summary className="flex cursor-pointer list-none items-start justify-between gap-4 rounded-xl outline-none transition-colors hover:bg-muted/35 focus-visible:ring-3 focus-visible:ring-ring/35 active:translate-y-px [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 py-1">
            <span className="flex flex-wrap items-center gap-2">
              {completedAt ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-success-soft px-2.5 py-1 text-xs font-medium text-brand-success-foreground">
                  <Check aria-hidden="true" className="size-3.5" /> Selesai
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-yellow-soft px-2.5 py-1 text-xs font-medium text-brand-yellow-foreground">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-brand-yellow-foreground"
                  />
                  Belum selesai
                </span>
              )}
              <span className="text-xs text-muted-foreground">Urutan {material.position}</span>
              {material.estimated_minutes ? (
                <span className="text-xs text-muted-foreground">
                  · {material.estimated_minutes} menit belajar
                </span>
              ) : null}
            </span>
            <span className="mt-2 block text-lg font-semibold tracking-tight text-foreground">
              {material.title}
            </span>
            <span className="mt-1 block text-xs font-medium text-primary">
              {material.course_name}
            </span>
            {material.description ? (
              <span className="mt-2 block max-w-3xl text-sm leading-6 text-muted-foreground">
                {material.description}
              </span>
            ) : null}
          </span>
          <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color,transform] group-open/material:rotate-180 group-open/material:bg-secondary group-open/material:text-primary">
            <ChevronDown aria-hidden="true" className="size-4" />
          </span>
        </summary>
        <div className="mt-4 border-t border-border pt-4">
          <MaterialContentView
            materialId={material.id}
            content={material.content}
            document={material.content_json}
          />
          <div className="mt-5 space-y-4">
            <MaterialAttachments materialId={material.id} attachments={material.attachments} />
            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              {completedAt ? (
                <p className="inline-flex items-center gap-2 text-sm font-medium text-brand-success-foreground">
                  <Check aria-hidden="true" className="size-4" />
                  Selesai {formatDate(completedAt)}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Tandai selesai setelah materi ini kamu pelajari.
                </p>
              )}
              {!completedAt ? (
                <Button onClick={onComplete} disabled={pending} className="shrink-0">
                  {pending ? (
                    "Menyimpan…"
                  ) : (
                    <>
                      <Check aria-hidden="true" /> Tandai selesai
                    </>
                  )}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </details>
    </article>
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
    <div role="status" aria-label="Memuat materi" className="space-y-5 p-5">
      <span className="sr-only">Memuat materi</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-2 border-b border-border pb-5 last:border-0"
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
          ? "Ubah kata kunci atau course untuk melihat materi lain."
          : "Materi yang dipublikasikan oleh pengajar akan muncul di sini."}
      </p>
    </div>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}
