"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, PencilLine } from "lucide-react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { editUserFormSchema } from "@/features/users/schemas/user-schemas";
import { useUpdateUser } from "@/features/users/hooks/use-users";
import type { UpdateManagedUserInput } from "@/features/users/services/user-service";
import type { UserRecord } from "@/features/users/types/user";

type EditUserValues = {
  identifier: string;
  full_name: string;
  status: "active" | "inactive";
};

export function UserEditDialog({
  user,
  onOpenChange,
  onUpdated,
}: {
  user: UserRecord | null;
  onOpenChange: (open: boolean) => void;
  onUpdated: () => void;
}) {
  const { mutate: update, isPending, error, reset: resetMutation } = useUpdateUser();
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<EditUserValues>({
    resolver: zodResolver(editUserFormSchema),
  });

  useEffect(() => {
    if (!user) return;
    reset({ identifier: user.identifier, full_name: user.full_name, status: user.status });
    resetMutation();
  }, [reset, resetMutation, user]);

  function submit(values: EditUserValues) {
    if (!user) return;
    const input: UpdateManagedUserInput = {
      identifier: values.identifier,
      full_name: values.full_name,
      status: values.status,
    };
    update(
      { id: user.id, input },
      {
        onSuccess: () => {
          onOpenChange(false);
          onUpdated();
        },
      },
    );
  }

  return (
    <Dialog open={Boolean(user)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(90dvh,52rem)] overflow-y-auto sm:max-w-xl">
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          <DialogHeaderWithIcon
            icon={PencilLine}
            title="Edit data pengguna"
            description="Perbarui identitas, nama, atau status akun. Perubahan dicatat di riwayat aktivitas."
          />

          <div className="space-y-4">
            <Field
              id="edit-user-identifier"
              label="NIS, NIP, atau username"
              error={errors.identifier?.message}
            >
              <Input
                id="edit-user-identifier"
                autoComplete="off"
                placeholder="NIS, NIP, atau username"
                aria-invalid={Boolean(errors.identifier)}
                {...register("identifier")}
              />
            </Field>
            <Field id="edit-user-name" label="Nama lengkap" error={errors.full_name?.message}>
              <Input
                id="edit-user-name"
                autoComplete="name"
                placeholder="Nama sesuai data sekolah"
                aria-invalid={Boolean(errors.full_name)}
                {...register("full_name")}
              />
            </Field>
            <Field id="edit-user-status" label="Status akun" error={errors.status?.message}>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <SelectField
                    variant="form"
                    id="edit-user-status"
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
            {user?.must_change_password ? (
              <p className="rounded-lg border border-border bg-muted/60 px-3.5 py-3 text-sm leading-5 text-muted-foreground">
                Pengguna masih harus mengganti kata sandi sementara saat masuk berikutnya.
              </p>
            ) : null}
            {error ? <FormError message={error.message} /> : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isPending || !user}>
              {isPending ? <LoaderCircle className="animate-spin" /> : null}
              {isPending ? "Menyimpan…" : "Simpan perubahan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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

function FormError({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3.5 py-3 text-sm leading-5 text-brand-coral-foreground"
    >
      {message}
    </p>
  );
}
