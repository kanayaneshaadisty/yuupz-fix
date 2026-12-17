"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, LoaderCircle } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetUserCredentialSchema } from "@/features/users/schemas/user-schemas";
import { useResetUserCredential } from "@/features/users/hooks/use-users";
import type { UserRecord } from "@/features/users/types/user";

type ResetCredentialValues = { temporary_password: string };

export function UserCredentialDialog({
  user,
  onOpenChange,
  onReset,
}: {
  user: UserRecord | null;
  onOpenChange: (open: boolean) => void;
  onReset: () => void;
}) {
  const {
    mutate: resetCredential,
    isPending,
    error,
    reset: resetMutation,
  } = useResetUserCredential();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResetCredentialValues>({
    resolver: zodResolver(resetUserCredentialSchema),
    defaultValues: { temporary_password: "" },
  });

  useEffect(() => {
    if (!user) return;
    reset({ temporary_password: "" });
    resetMutation();
  }, [reset, resetMutation, user]);

  function submit(values: ResetCredentialValues) {
    if (!user) return;
    resetCredential(
      { id: user.id, password: values.temporary_password },
      {
        onSuccess: () => {
          onOpenChange(false);
          onReset();
        },
      },
    );
  }

  return (
    <Dialog open={Boolean(user)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(90dvh,52rem)] overflow-y-auto sm:max-w-xl">
        <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
          <DialogHeaderWithIcon
            icon={KeyRound}
            tone="warning"
            title="Reset kata sandi"
            description={
              <>
                Tetapkan kata sandi sementara baru untuk {user?.full_name ?? "pengguna ini"}.
                Semua sesi aktif akan diakhiri dan pengguna perlu mengganti kata sandi saat
                masuk.
              </>
            }
            descriptionClassName="leading-6"
          />

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-temporary-password" className="text-sm font-medium">
                Kata sandi sementara baru
              </Label>
              <Input
                id="reset-temporary-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                aria-invalid={Boolean(errors.temporary_password)}
                aria-describedby="reset-password-hint"
                placeholder="Minimal 8 karakter"
                {...register("temporary_password")}
              />
              <p id="reset-password-hint" className="text-xs leading-5 text-muted-foreground">
                Maksimal 72 byte UTF-8. Sampaikan kata sandi baru kepada pengguna secara aman.
              </p>
              {errors.temporary_password ? (
                <p className="text-xs leading-5 text-destructive">
                  {errors.temporary_password.message}
                </p>
              ) : null}
            </div>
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
              {isPending ? "Memperbarui…" : "Reset kata sandi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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
