"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Plus,
  Search,
  UserRoundCheck,
  UserRoundMinus,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { ROLE_LABELS, type Role } from "@/domain/identity/roles";
import { useUpdateUser, useUsers } from "@/features/users/hooks/use-users";
import { UserCreateDialog } from "@/features/users/components/user-create-dialog";
import { UserCredentialDialog } from "@/features/users/components/user-credential-dialog";
import { UserEditDialog } from "@/features/users/components/user-edit-dialog";
import { UserDirectoryTable } from "@/features/users/components/user-directory-table";
import { UserWorkbookActions } from "@/features/users/components/user-workbook-actions";
import type { UserRecord } from "@/features/users/types/user";

type OpenDialog = "create" | "edit" | "credential" | null;

export function UserDirectory({
  actorId,
  visibleRoles,
  createRoles,
}: {
  actorId: string;
  visibleRoles: Role[];
  createRoles: Role[];
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [statusUser, setStatusUser] = useState<UserRecord | null>(null);
  const directory = useUsers({
    page,
    per_page: 20,
    search: debouncedSearch,
    role: roleFilter,
  });
  const updateUser = useUpdateUser();

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  function openDialog(nextDialog: Exclude<OpenDialog, null>, user?: UserRecord) {
    setSelectedUser(user ?? null);
    setDialog(nextDialog);
  }

  function closeDialog(open: boolean) {
    if (!open) {
      setDialog(null);
      setSelectedUser(null);
    }
  }

  function confirmStatusChange() {
    if (!statusUser) return;
    const nextStatus = statusUser.status === "active" ? "inactive" : "active";
    updateUser.mutate(
      { id: statusUser.id, input: { status: nextStatus } },
      {
        onSuccess: () => {
          toast.success(
            nextStatus === "active"
              ? `Akun ${statusUser.full_name} diaktifkan.`
              : `Akun ${statusUser.full_name} dinonaktifkan.`,
          );
          setStatusUser(null);
          updateUser.reset();
        },
      },
    );
  }

  const users = directory.data?.data ?? [];
  const total = directory.data?.meta.total ?? 0;
  const totalPages = Math.max(1, directory.data?.meta.total_pages ?? 1);

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        eyebrow="Pengelolaan sekolah"
        title="Pengguna"
        description="Kelola akun sekolah sesuai cakupan aksesmu. Akun dibuat oleh staf yang berwenang; pendaftaran mandiri tidak tersedia."
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-start">
            <UserWorkbookActions
              search={debouncedSearch}
              role={roleFilter}
              onImported={() => {
                setPage(1);
                setSearch("");
                setDebouncedSearch("");
                setRoleFilter("");
              }}
            />
            {createRoles.length ? (
              <Button className="h-10 w-full sm:w-auto" onClick={() => openDialog("create")}>
                <Plus aria-hidden="true" />
                Tambah pengguna
              </Button>
            ) : null}
          </div>
        }
      />

      <section
        aria-labelledby="user-directory-heading"
        className="overflow-hidden rounded-2xl border border-border bg-card"
      >
        <div className="flex flex-col gap-4 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="user-directory-heading"
                className="text-base font-semibold tracking-[-0.02em]"
              >
                Direktori akun
              </h2>
              <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
                {directory.isPending ? "…" : total}
              </span>
            </div>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {directory.isFetching && !directory.isPending
                ? "Memperbarui daftar…"
                : "Hasil mengikuti role yang dapat kamu kelola."}
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-[minmax(220px,1fr)_190px]">
            <label className="relative block">
              <span className="sr-only">Cari nama atau identitas</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                className="h-10 pl-9"
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama atau identitas"
              />
            </label>
            <label className="block">
              <span className="sr-only">Filter berdasarkan role</span>
              <SelectField
                value={roleFilter || "all"}
                variant="filter"
                onValueChange={(value) => {
                  setRoleFilter(value === "all" ? "" : value);
                  setPage(1);
                }}
                placeholder="Semua role"
                options={[
                  { value: "all", label: "Semua role" },
                  ...visibleRoles.map((role) => ({ value: role, label: ROLE_LABELS[role] })),
                ]}
              />
            </label>
          </div>
        </div>

        {directory.isPending ? (
          <DirectoryLoading />
        ) : directory.isError ? (
          <div className="m-4 flex flex-col items-start gap-3 rounded-xl border border-brand-coral-border bg-brand-coral-soft p-4 sm:m-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-brand-coral-foreground"
              />
              <p className="text-sm leading-5 text-brand-coral-foreground" role="alert">
                {directory.error.message}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void directory.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : (
          <>
            <UserDirectoryTable
              users={users}
              actorId={actorId}
              canCreate={createRoles.length > 0}
              isFiltered={Boolean(debouncedSearch || roleFilter)}
              onCreate={() => openDialog("create")}
              onAction={(action, user) => {
                if (action === "status") {
                  setStatusUser(user);
                  updateUser.reset();
                  return;
                }
                openDialog(action, user);
              }}
            />

            <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {total === 0
                  ? "Tidak ada hasil"
                  : `Halaman ${page} dari ${totalPages} · ${total} akun`}
              </p>
              <nav
                className="flex items-center justify-between gap-2 sm:justify-end"
                aria-label="Navigasi halaman pengguna"
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || directory.isFetching}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                >
                  <ChevronLeft aria-hidden="true" />
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || directory.isFetching}
                  onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                >
                  Berikutnya
                  <ChevronRight aria-hidden="true" />
                </Button>
              </nav>
            </div>
          </>
        )}
      </section>

      <UserCreateDialog
        open={dialog === "create"}
        onOpenChange={closeDialog}
        roles={createRoles}
        onCreated={() => {
          setPage(1);
          setSearch("");
          setRoleFilter("");
          toast.success("Akun berhasil dibuat.");
        }}
      />
      <UserEditDialog
        user={dialog === "edit" ? selectedUser : null}
        onOpenChange={closeDialog}
        onUpdated={() => toast.success("Data pengguna berhasil diperbarui.")}
      />
      <UserCredentialDialog
        user={dialog === "credential" ? selectedUser : null}
        onOpenChange={closeDialog}
        onReset={() => toast.success("Kata sandi sementara berhasil diperbarui.")}
      />
      <StatusChangeDialog
        user={statusUser}
        pending={updateUser.isPending}
        error={updateUser.error?.message}
        onOpenChange={(open) => {
          if (!open && !updateUser.isPending) setStatusUser(null);
        }}
        onConfirm={confirmStatusChange}
      />
    </div>
  );
}

function DirectoryLoading() {
  return (
    <div className="space-y-3 p-4 sm:p-5" aria-label="Memuat pengguna" role="status">
      <span className="sr-only">Memuat direktori pengguna</span>
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} aria-hidden="true" className="flex items-center gap-4 py-3">
          <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/5 animate-pulse rounded bg-muted" />
          <div className="h-6 w-20 animate-pulse rounded-md bg-muted" />
          <div className="ml-auto h-8 w-24 animate-pulse rounded-lg bg-muted" />
        </div>
      ))}
    </div>
  );
}

function StatusChangeDialog({
  user,
  pending,
  error,
  onOpenChange,
  onConfirm,
}: {
  user: UserRecord | null;
  pending: boolean;
  error?: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const deactivate = user?.status === "active";

  return (
    <Dialog
      open={Boolean(user)}
      onOpenChange={(open) => {
        if (!pending) onOpenChange(open);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeaderWithIcon
          icon={deactivate ? UserRoundMinus : UserRoundCheck}
          tone={deactivate ? "destructive" : "default"}
          title={deactivate ? "Nonaktifkan akun?" : "Aktifkan akun?"}
          description={
            deactivate
              ? (user?.full_name ?? "Pengguna ini") +
                " tidak akan dapat masuk sampai akunnya diaktifkan kembali. Sesi aktif akan diakhiri."
              : (user?.full_name ?? "Pengguna ini") +
                " dapat masuk kembali setelah akun diaktifkan."
          }
        />
        {error ? (
          <p
            className="rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3.5 py-3 text-sm text-brand-coral-foreground"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <DialogFooter>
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
            variant={deactivate ? "destructive" : "default"}
            disabled={pending || !user}
            onClick={onConfirm}
          >
            {pending ? "Memperbarui…" : deactivate ? "Nonaktifkan akun" : "Aktifkan akun"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
