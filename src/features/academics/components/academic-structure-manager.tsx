"use client";

import { useState } from "react";
import { BookOpenText, CalendarRange, GraduationCap, Pencil, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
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
import { useAcademicStructure } from "@/features/academics/hooks/use-academics";
import {
  AcademicEntityDeleteDialog,
  AcademicEntityEditorDialog,
  type AcademicEntityDelete,
  type AcademicEntityEditor,
} from "@/features/academics/components/academic-management-dialogs";

type StructureKind = "year" | "class" | "subject";

const sections: { kind: StructureKind; label: string; icon: typeof CalendarRange }[] = [
  { kind: "year", label: "Tahun ajaran", icon: CalendarRange },
  { kind: "class", label: "Kelas", icon: GraduationCap },
  { kind: "subject", label: "Mata pelajaran", icon: BookOpenText },
];

export function AcademicStructureManager() {
  const structure = useAcademicStructure();
  const [kind, setKind] = useState<StructureKind>("year");
  const [editor, setEditor] = useState<AcademicEntityEditor | null>(null);
  const [deletion, setDeletion] = useState<AcademicEntityDelete | null>(null);
  const pending =
    structure.years.isPending || structure.classes.isPending || structure.subjects.isPending;
  const error = structure.years.error ?? structure.classes.error ?? structure.subjects.error;
  const years = structure.years.data ?? [];
  const classes = structure.classes.data ?? [];
  const subjects = structure.subjects.data ?? [];
  const count =
    kind === "year" ? years.length : kind === "class" ? classes.length : subjects.length;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-[-0.02em]">Kelola struktur</h2>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-muted-foreground">
            Atur tahun ajaran, kelas, dan mata pelajaran. Course tetap dikelola dari daftar
            Course.
          </p>
        </div>
        <Button
          onClick={() => setEditor({ kind })}
          disabled={pending || Boolean(error)}
          className="w-full sm:w-auto"
        >
          <Plus aria-hidden="true" />
          Tambah{" "}
          {kind === "year" ? "tahun ajaran" : kind === "class" ? "kelas" : "mata pelajaran"}
        </Button>
      </div>

      <nav
        className="flex w-full gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1 sm:w-fit"
        aria-label="Kategori struktur akademik"
      >
        {sections.map((section) => {
          const Icon = section.icon;
          const active = section.kind === kind;
          const itemCount =
            section.kind === "year"
              ? years.length
              : section.kind === "class"
                ? classes.length
                : subjects.length;
          return (
            <button
              key={section.kind}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => setKind(section.kind)}
              className={
                active
                  ? "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
                  : "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
              }
            >
              <Icon aria-hidden="true" className="size-4" />
              {section.label}
              <span className="rounded-full bg-background/70 px-1.5 py-0.5 text-xs">
                {itemCount}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {error ? (
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-brand-coral-foreground" role="alert">
              Data struktur belum dapat dimuat: {error.message}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                void Promise.all([
                  structure.years.refetch(),
                  structure.classes.refetch(),
                  structure.subjects.refetch(),
                ])
              }
            >
              Coba lagi
            </Button>
          </div>
        ) : pending ? (
          <div role="status" aria-label="Memuat struktur akademik" className="space-y-3 p-5">
            <span className="sr-only">Memuat struktur akademik</span>
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="h-12 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
        ) : count === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-semibold text-foreground">
              Belum ada{" "}
              {kind === "year" ? "tahun ajaran" : kind === "class" ? "kelas" : "mata pelajaran"}
            </p>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">
              Tambahkan data pertama agar sekolah dapat mulai menyusun course.
            </p>
          </div>
        ) : kind === "year" ? (
          <Table>
            <TableCaption className="sr-only">Daftar tahun ajaran</TableCaption>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="min-w-44 pl-4 sm:pl-5">Tahun ajaran</TableHead>
                <TableHead>Periode</TableHead>
                <TableHead>Status</TableHead>
                <TableActionHeader />
              </TableRow>
            </TableHeader>
            <TableBody>
              {years.map((year) => (
                <TableRow key={year.id}>
                  <TableCell className="pl-4 font-semibold sm:pl-5">{year.name}</TableCell>
                  <TableCell>
                    {formatDate(year.starts_on)} – {formatDate(year.ends_on)}
                  </TableCell>
                  <TableCell>
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
                      {year.status === "active" ? "Aktif" : "Nonaktif"}
                    </span>
                  </TableCell>
                  <Actions
                    name={year.name}
                    onEdit={() => setEditor({ kind: "year", record: year })}
                    onDelete={() => setDeletion({ kind: "year", id: year.id, name: year.name })}
                  />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : kind === "class" ? (
          <Table>
            <TableCaption className="sr-only">Daftar kelas</TableCaption>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="min-w-40 pl-4 sm:pl-5">Kelas</TableHead>
                <TableHead>Tingkat</TableHead>
                <TableHead>Tahun ajaran</TableHead>
                <TableActionHeader />
              </TableRow>
            </TableHeader>
            <TableBody>
              {classes.map((group) => (
                <TableRow key={group.id}>
                  <TableCell className="pl-4 font-semibold sm:pl-5">{group.name}</TableCell>
                  <TableCell>Kelas {group.grade_level}</TableCell>
                  <TableCell>
                    {years.find((year) => year.id === group.academic_year_id)?.name ??
                      "Tahun ajaran tidak ditemukan"}
                  </TableCell>
                  <Actions
                    name={group.name}
                    onEdit={() => setEditor({ kind: "class", record: group })}
                    onDelete={() =>
                      setDeletion({ kind: "class", id: group.id, name: group.name })
                    }
                  />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Table>
            <TableCaption className="sr-only">Daftar mata pelajaran</TableCaption>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="min-w-32 pl-4 sm:pl-5">Kode</TableHead>
                <TableHead>Mata pelajaran</TableHead>
                <TableActionHeader />
              </TableRow>
            </TableHeader>
            <TableBody>
              {subjects.map((subject) => (
                <TableRow key={subject.id}>
                  <TableCell className="pl-4 font-mono font-semibold sm:pl-5">
                    {subject.code}
                  </TableCell>
                  <TableCell>{subject.name}</TableCell>
                  <Actions
                    name={subject.name}
                    onEdit={() => setEditor({ kind: "subject", record: subject })}
                    onDelete={() =>
                      setDeletion({ kind: "subject", id: subject.id, name: subject.name })
                    }
                  />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {editor ? (
        <AcademicEntityEditorDialog
          entity={editor}
          options={{ years, classes, subjects }}
          onManageStructure={() => {
            setEditor(null);
            setKind("year");
          }}
          onOpenChange={(open) => {
            if (!open) setEditor(null);
          }}
        />
      ) : null}
      {deletion ? (
        <AcademicEntityDeleteDialog
          entity={deletion}
          onOpenChange={(open) => {
            if (!open) setDeletion(null);
          }}
        />
      ) : null}
    </section>
  );
}

function Actions({
  name,
  onEdit,
  onDelete,
}: {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <TableActionsCell>
      <TableActionButton label={"Edit " + name} onClick={onEdit}>
        <Pencil aria-hidden="true" />
      </TableActionButton>
      <TableActionButton label={"Hapus " + name} tone="destructive" onClick={onDelete}>
        <Trash2 aria-hidden="true" />
      </TableActionButton>
    </TableActionsCell>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(value),
  );
}
