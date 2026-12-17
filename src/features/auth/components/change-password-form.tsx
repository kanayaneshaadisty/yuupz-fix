"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  changePasswordSchema,
  type ChangePasswordValues,
} from "@/features/auth/schemas/change-password-schema";

type ChangePasswordResponse = {
  success?: boolean;
  message?: string;
};

export function ChangePasswordForm() {
  const router = useRouter();
  const [showPasswords, setShowPasswords] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmation: "" },
  });

  async function submit(values: ChangePasswordValues) {
    setServerError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/account/password", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json().catch(() => null)) as ChangePasswordResponse | null;

      if (!response.ok || result?.success !== true) {
        setServerError(result?.message ?? "Kata sandi belum bisa diperbarui.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setServerError("Koneksi terputus. Kata sandi belum bisa diperbarui.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit(submit)} noValidate>
      {(
        [
          ["currentPassword", "Kata sandi saat ini", "current-password"],
          ["newPassword", "Kata sandi baru", "new-password"],
          ["confirmation", "Ulangi kata sandi baru", "new-password"],
        ] as const
      ).map(([field, label, autoComplete]) => {
        const error = errors[field]?.message;
        const errorId = `${field}-error`;

        return (
          <div className="space-y-2" key={field}>
            <Label className="text-sm font-semibold" htmlFor={field}>
              {label}
            </Label>
            <div className="relative">
              <LockKeyhole
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
              />
              <Input
                autoComplete={autoComplete}
                className="h-12 rounded-xl border-input bg-white pl-11 pr-12 text-[15px] shadow-none focus-visible:border-primary focus-visible:ring-primary/15"
                id={field}
                aria-describedby={error ? errorId : undefined}
                aria-invalid={Boolean(error)}
                type={showPasswords ? "text" : "password"}
                {...register(field)}
              />
              {field === "newPassword" ? (
                <Button
                  aria-label={showPasswords ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="absolute right-1.5 top-1/2 size-9 -translate-y-1/2 text-muted-foreground hover:bg-transparent hover:text-foreground"
                  onClick={() => setShowPasswords((visible) => !visible)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  {showPasswords ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              ) : null}
            </div>
            {error ? (
              <p className="text-sm text-destructive" id={errorId}>
                {error}
              </p>
            ) : null}
          </div>
        );
      })}

      <p className="text-xs leading-5 text-muted-foreground">
        Gunakan minimal 8 karakter. Kata sandi ini akan dipakai saat kamu masuk berikutnya.
      </p>

      {serverError ? (
        <p
          aria-live="polite"
          className="rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3.5 py-3 text-sm leading-5 text-brand-coral-foreground"
          role="alert"
        >
          {serverError}
        </p>
      ) : null}

      <Button
        className="h-12 w-full justify-between rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground shadow-none hover:bg-primary/90"
        disabled={isSubmitting}
        type="submit"
      >
        <span>{isSubmitting ? "Menyimpan…" : "Simpan kata sandi baru"}</span>
        {isSubmitting ? (
          <LoaderCircle aria-hidden="true" className="size-[18px] animate-spin" />
        ) : (
          <ArrowRight aria-hidden="true" className="size-[18px]" />
        )}
      </Button>
    </form>
  );
}
