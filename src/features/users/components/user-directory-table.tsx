"use client";

import {
  KeyRound,
  PencilLine,
  Plus,
  UserRoundCheck,
  UserRoundMinus,
  UsersRound,
} from "lucide-react";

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
import { ROLE_LABELS } from "@/domain/identity/roles";
import type { UserRecord } from "@/features/users/types/user";

type UserAction = "edit" | "credential" | "status";
type Props = {
  users: UserRecord[];
  actorId: string;
  canCreate: boolean;
  isFiltered: boolean;
  onCreate: () => void;
  onAction: (action: UserAction, user: UserRecord) => void;
};

export function UserDirectoryTable({
  users,
  actorId,
  canCreate,
  isFiltered,
  onCreate,
  onAction,
}: Props) {
  return (
    <Table>
      <TableCaption className="sr-only">
        Daftar akun pengguna sekolah yang dapat dikelola
      </TableCaption>
      <TableHeader>
        <TableRow className="bg-muted/50 hover:bg-muted/50">
          <TableHead className="min-w-56 pl-4 sm:pl-5">Nama pengguna</TableHead>
          <TableHead className="min-w-36">Identitas</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
          <TableActionHeader className="w-36">Aksi</TableActionHeader>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => {
          const isSelf = user.id === actorId;
          return (
            <TableRow key={user.id}>
              <TableCell className="max-w-64 pl-4 sm:pl-5">
                <div className="truncate font-semibold text-foreground" title={user.full_name}>
                  {user.full_name}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Dibuat {formatDate(user.created_at)}
                </div>
              </TableCell>
              <TableCell className="font-mono text-xs text-muted-foreground">
                {user.identifier}
              </TableCell>
              <TableCell>
                <span className="inline-flex items-center rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground">
                  {ROLE_LABELS[user.role]}
                </span>
              </TableCell>
              <TableCell>
                <StatusBadge status={user.status} />
              </TableCell>
              <TableActionsCell className="px-2">
                <TableActionButton
                  label={`Edit data ${user.full_name}`}
                  onClick={() => onAction("edit", user)}
                >
                  <PencilLine aria-hidden="true" />
                </TableActionButton>
                <TableActionButton
                  label={`Reset kata sandi ${user.full_name}`}
                  tone="muted"
                  onClick={() => onAction("credential", user)}
                >
                  <KeyRound aria-hidden="true" />
                </TableActionButton>
                {!isSelf ? (
                  <TableActionButton
                    label={`${user.status === "active" ? "Nonaktifkan" : "Aktifkan"} akun ${user.full_name}`}
                    tone={user.status === "active" ? "destructive" : "primary"}
                    onClick={() => onAction("status", user)}
                  >
                    {user.status === "active" ? (
                      <UserRoundMinus aria-hidden="true" />
                    ) : (
                      <UserRoundCheck aria-hidden="true" />
                    )}
                  </TableActionButton>
                ) : null}
              </TableActionsCell>
            </TableRow>
          );
        })}
        {users.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5} className="px-5 py-12 text-center">
              <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <UsersRound aria-hidden="true" className="size-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-foreground">
                {isFiltered ? "Belum ada akun yang cocok" : "Belum ada akun dalam direktori"}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-sm leading-5 text-muted-foreground">
                {isFiltered
                  ? "Ubah kata pencarian atau filter role untuk melihat hasil lain."
                  : "Akun sekolah yang sudah dibuat akan muncul di sini."}
              </p>
              {canCreate && !isFiltered ? (
                <Button className="mt-4" size="sm" onClick={onCreate}>
                  <Plus aria-hidden="true" />
                  Buat akun pertama
                </Button>
              ) : null}
            </TableCell>
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
  );
}

function StatusBadge({ status }: { status: UserRecord["status"] }) {
  const active = status === "active";
  return (
    <span
      className={
        active
          ? "inline-flex items-center gap-1.5 rounded-full bg-brand-success-soft px-2.5 py-1 text-xs font-medium text-brand-success-foreground"
          : "inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground"
      }
    >
      <span
        className={
          active
            ? "size-1.5 rounded-full bg-brand-success-foreground"
            : "size-1.5 rounded-full bg-muted-foreground"
        }
      />
      {active ? "Aktif" : "Nonaktif"}
    </span>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "tanggal tidak tersedia";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date);
}
