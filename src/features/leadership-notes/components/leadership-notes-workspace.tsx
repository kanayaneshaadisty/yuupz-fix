"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { ROLE_LABELS } from "@/domain/identity/roles";
import { ApiClientError } from "@/lib/api-client";
import { leadershipNoteInputSchema } from "@/features/leadership-notes/schemas/leadership-note-schema";
import type { LeadershipNote, LeadershipNoteInput } from "@/features/leadership-notes/types";
import {
  createLeadershipNote,
  deleteLeadershipNote,
  listLeadershipNotes,
  updateLeadershipNote,
} from "@/features/leadership-notes/services/leadership-notes-service";

type LeadershipRole = "headmaster" | "curriculum_coordinator";
type MutationInput = { id?: string; input: LeadershipNoteInput };

const statusOptions = [
  { value: "open", label: "Belum dimulai" },
  { value: "in_progress", label: "Sedang berjalan" },
  { value: "done", label: "Selesai" },
];

const statusLabels: Record<LeadershipNote["status"], string> = {
  open: "Belum dimulai",
  in_progress: "Sedang berjalan",
  done: "Selesai",
};

export function LeadershipNotesWorkspace({
  role,
  ownerKey,
}: {
  role: LeadershipRole;
  ownerKey: string;
}) {
  const queryClient = useQueryClient();
  const notes = useQuery({
    queryKey: ["leadership-notes", role, ownerKey],
    queryFn: listLeadershipNotes,
  });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeadershipNote | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeadershipNote | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<LeadershipNoteInput["status"]>("open");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const refreshNotes = () =>
    queryClient.invalidateQueries({ queryKey: ["leadership-notes", role, ownerKey] });
  const save = useMutation({
    mutationFn: ({ id, input }: MutationInput) =>
      id ? updateLeadershipNote(id, input) : createLeadershipNote(input),
    onSuccess: async (_note, variables) => {
      await refreshNotes();
      setFormOpen(false);
      setNotice(variables.id ? "Catatan diperbarui." : "Catatan ditambahkan.");
    },
  });
  const remove = useMutation({
    mutationFn: deleteLeadershipNote,
    onSuccess: async () => {
      await refreshNotes();
      setDeleteTarget(null);
      setNotice("Catatan dihapus.");
    },
  });

  function openCreate() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setStatus("open");
    setFormError("");
    save.reset();
    setFormOpen(true);
  }

  function openEdit(note: LeadershipNote) {
    setEditing(note);
    setTitle(note.title);
    setDescription(note.description);
    setStatus(note.status);
    setFormError("");
    save.reset();
    setFormOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const parsed = leadershipNoteInputSchema.safeParse({ title, description, status });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Periksa kembali isi catatan.");
      return;
    }
    save.mutate({ id: editing?.id, input: parsed.data });
  }

  const isCurriculum = role === "curriculum_coordinator";
  const heading = isCurriculum ? "Tindak Lanjut" : "Catatan Evaluasi";
  const pageDescription = isCurriculum
    ? "Simpan tindak lanjut koordinasi akademik yang ingin kamu pantau."
    : "Simpan catatan evaluasi sekolah untuk ditinjau kembali.";

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow={ROLE_LABELS[role]}
        title={heading}
        description={pageDescription}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => void notes.refetch()}
              disabled={notes.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-4 ${notes.isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
              />
              Perbarui
            </Button>
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" className="size-4" />
              Tambah catatan
            </Button>
          </>
        }
      />

      <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm leading-6 text-muted-foreground">
        Catatan hanya terlihat oleh akun yang membuatnya. Hindari memasukkan nama siswa, nilai
        individual, atau data akun.
      </p>

      {notice ? (
        <p role="status" className="text-sm font-medium text-primary">
          {notice}
        </p>
      ) : null}
      {notes.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <p role="alert" className="text-sm text-foreground">
            {errorMessage(notes.error, "Catatan belum dapat dimuat.")}
          </p>
          <Button variant="outline" onClick={() => void notes.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : null}
      {notes.isPending ? (
        <div className="grid gap-3 md:grid-cols-2" role="status" aria-label="Memuat catatan">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-2xl border border-border bg-card motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : null}
      {notes.data?.length === 0 && !notes.isError ? (
        <section className="rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <ClipboardList aria-hidden="true" className="size-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-foreground">Belum ada catatan</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
            Tambahkan catatan singkat agar tindak lanjutmu mudah ditemukan kembali.
          </p>
          <Button className="mt-4" onClick={openCreate}>
            <Plus aria-hidden="true" className="size-4" />
            Tambah catatan
          </Button>
        </section>
      ) : null}
      {notes.data?.length ? (
        <ul className="grid min-w-0 gap-3 md:grid-cols-2">
          {notes.data.map((note) => (
            <li key={note.id} className="min-w-0">
              <article className="flex h-full min-w-0 flex-col rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="min-w-0 flex-1 break-words font-semibold tracking-tight text-foreground">
                    {note.title}
                  </h2>
                  <Badge variant="secondary">{statusLabels[note.status]}</Badge>
                </div>
                <p className="mt-3 min-h-10 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
                  {note.description || "Tanpa keterangan tambahan."}
                </p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <time className="text-xs text-muted-foreground" dateTime={note.updated_at}>
                    Diperbarui {formatDate(note.updated_at)}
                  </time>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(note)}
                      aria-label={`Ubah catatan ${note.title}`}
                    >
                      <Pencil aria-hidden="true" className="size-3.5" />
                      Ubah
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        remove.reset();
                        setDeleteTarget(note);
                      }}
                      aria-label={`Hapus catatan ${note.title}`}
                    >
                      <Trash2 aria-hidden="true" className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : null}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[min(88dvh,760px)] overflow-y-auto sm:max-w-xl">
          <DialogHeaderWithIcon
            icon={ClipboardList}
            title={editing ? "Ubah catatan" : "Tambah catatan"}
            description="Catatan ini bersifat pribadi dan tidak mengubah akun, kelas, atau nilai."
          />
          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-2">
              <label
                htmlFor="leadership-note-title"
                className="text-sm font-medium text-foreground"
              >
                Judul
              </label>
              <Input
                id="leadership-note-title"
                autoComplete="off"
                maxLength={100}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Contoh: Tindak lanjut rapat akademik"
                required
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor="leadership-note-description"
                className="text-sm font-medium text-foreground"
              >
                Keterangan
              </label>
              <Textarea
                id="leadership-note-description"
                maxLength={1200}
                rows={4}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Catat tindak lanjut tanpa data pribadi siswa."
                aria-describedby="leadership-note-privacy"
              />
              <p
                id="leadership-note-privacy"
                className="text-xs leading-5 text-muted-foreground"
              >
                Ringkas dan tanpa identitas pribadi siswa.
              </p>
            </div>
            <div className="space-y-2">
              <label
                htmlFor="leadership-note-status"
                className="text-sm font-medium text-foreground"
              >
                Status
              </label>
              <SelectField
                id="leadership-note-status"
                value={status}
                onValueChange={(value) => setStatus(value as LeadershipNoteInput["status"])}
                placeholder="Pilih status"
                options={statusOptions}
                variant="form"
              />
            </div>
            {formError || save.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError || errorMessage(save.error, "Catatan belum dapat disimpan.")}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending
                  ? "Menyimpan..."
                  : editing
                    ? "Simpan perubahan"
                    : "Simpan catatan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeaderWithIcon
            icon={Trash2}
            tone="destructive"
            title="Hapus catatan"
            description={
              <>Catatan “{deleteTarget?.title}” akan dihapus dari daftar pribadi kamu.</>
            }
          />
          {remove.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(remove.error, "Catatan belum dapat dihapus.")}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={remove.isPending}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteTarget && remove.mutate(deleteTarget.id)}
              disabled={!deleteTarget || remove.isPending}
            >
              {remove.isPending ? "Menghapus..." : "Hapus catatan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "waktu tidak tersedia";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date);
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiClientError ? error.message : fallback;
}
