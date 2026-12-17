"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, UserRoundPlus } from "lucide-react";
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
import { ROLE_LABELS, type Role } from "@/domain/identity/roles";
import { createUserSchema } from "@/features/users/schemas/user-schemas";
import { useCreateUser } from "@/features/users/hooks/use-users";
import type { CreateManagedUserInput } from "@/features/users/services/user-service";
import styles from "./user-create-dialog.module.css";

type CreateUserValues = {
  identifier: string;
  full_name: string;
  role: CreateManagedUserInput["role"];
  temporary_password: string;
};

export function UserCreateDialog({
  open,
  onOpenChange,
  roles,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: Role[];
  onCreated: () => void;
}) {
  const { mutate: create, isPending, error, reset: resetMutation } = useCreateUser();
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      identifier: "",
      full_name: "",
      role: (roles[0] ?? "student") as CreateUserValues["role"],
      temporary_password: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        identifier: "",
        full_name: "",
        role: (roles[0] ?? "student") as CreateUserValues["role"],
        temporary_password: "",
      });
      resetMutation();
    }
  }, [open, reset, resetMutation, roles]);

  function submit(values: CreateUserValues) {
    create(values, {
      onSuccess: () => {
        onOpenChange(false);
        onCreated();
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(90dvh,52rem)] overflow-y-auto sm:max-w-xl">
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          <DialogHeaderWithIcon
            icon={UserRoundPlus}
            title="Tambah pengguna"
            description="Buat akun sekolah dengan kata sandi sementara. Pengguna akan diminta menggantinya saat pertama masuk."
          />

          <div className={styles.body}>
            <div className={styles.fields}>
              <Field
                id="new-user-identifier"
                label="NIS, NIP, atau username"
                error={errors.identifier?.message}
              >
                <Input
                  id="new-user-identifier"
                  autoComplete="off"
                  placeholder="Contoh: 20260021"
                  aria-invalid={Boolean(errors.identifier)}
                  aria-describedby={errors.identifier ? "new-user-identifier-error" : undefined}
                  {...register("identifier")}
                />
              </Field>
              <Field id="new-user-name" label="Nama lengkap" error={errors.full_name?.message}>
                <Input
                  id="new-user-name"
                  autoComplete="name"
                  placeholder="Nama sesuai data sekolah"
                  aria-invalid={Boolean(errors.full_name)}
                  aria-describedby={errors.full_name ? "new-user-name-error" : undefined}
                  {...register("full_name")}
                />
              </Field>
              <Field id="new-user-role" label="Peran" error={errors.role?.message}>
                <Controller
                  control={control}
                  name="role"
                  render={({ field }) => (
                    <SelectField
                      variant="form"
                      id="new-user-role"
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder="Pilih role"
                      invalid={Boolean(errors.role)}
                      ariaDescribedBy={errors.role ? "new-user-role-error" : undefined}
                      options={roles.map((role) => ({ value: role, label: ROLE_LABELS[role] }))}
                    />
                  )}
                />
              </Field>
              <Field
                id="new-user-password"
                label="Kata sandi sementara"
                error={errors.temporary_password?.message}
              >
                <Input
                  id="new-user-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  placeholder="Minimal 8 karakter"
                  aria-invalid={Boolean(errors.temporary_password)}
                  aria-describedby={
                    errors.temporary_password ? "new-user-password-error" : undefined
                  }
                  {...register("temporary_password")}
                />
              </Field>
              {error ? <FormError message={error.message} /> : null}
            </div>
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
            <Button type="submit" disabled={isPending}>
              {isPending ? <LoaderCircle className="animate-spin" /> : null}
              {isPending ? "Menyimpan…" : "Buat akun"}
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
    <div className={styles.field}>
      <Label htmlFor={id} className={styles.label}>
        {label}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className={styles.fieldError}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function FormError({ message }: { message: string }) {
  return (
    <p role="alert" className={styles.formError}>
      {message}
    </p>
  );
}
