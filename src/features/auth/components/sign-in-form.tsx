"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff, IdCard, LockKeyhole, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInSchema, type SignInValues } from "@/features/auth/schemas/sign-in-schema";
import styles from "./sign-in-form.module.css";

type AuthResponse = {
  success?: boolean;
  message?: string;
};

export function SignInForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { identifier: "", password: "" },
  });

  async function submit(values: SignInValues) {
    setServerError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/sign-in/username", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: values.identifier,
          password: values.password,
          callbackURL: "/dashboard",
        }),
      });
      const result = (await response.json().catch(() => null)) as AuthResponse | null;

      if (!response.ok || result?.success !== true) {
        setServerError(result?.message ?? "Belum bisa masuk. Periksa koneksi lalu coba lagi.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setServerError("Koneksi ke layanan masuk terputus. Coba lagi sebentar.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit(submit)} noValidate>
      <div className={styles.fieldGroup}>
        <Label className={styles.label} htmlFor="identifier">
          NIS, NIP, atau username
        </Label>
        <div className={styles.inputWrap}>
          <IdCard aria-hidden="true" className={styles.inputIcon} />
          <Input
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            className={styles.input}
            id="identifier"
            aria-describedby={errors.identifier ? "identifier-error" : undefined}
            aria-invalid={Boolean(errors.identifier)}
            placeholder="Masukkan ID sekolah kamu"
            {...register("identifier")}
          />
        </div>
        {errors.identifier ? (
          <p className="text-sm text-destructive" id="identifier-error">
            {errors.identifier.message}
          </p>
        ) : null}
      </div>

      <div className={styles.fieldGroup}>
        <Label className={styles.label} htmlFor="password">
          Kata sandi
        </Label>
        <div className={styles.inputWrap}>
          <LockKeyhole aria-hidden="true" className={styles.inputIcon} />
          <Input
            autoComplete="current-password"
            className={`${styles.input} ${styles.passwordInput}`}
            id="password"
            aria-describedby={errors.password ? "password-error" : undefined}
            aria-invalid={Boolean(errors.password)}
            placeholder="Masukkan kata sandi"
            type={showPassword ? "text" : "password"}
            {...register("password")}
          />
          <Button
            aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            aria-controls="password"
            aria-pressed={showPassword}
            className={styles.passwordToggle}
            onClick={() => setShowPassword((visible) => !visible)}
            size="icon"
            type="button"
            variant="ghost"
          >
            {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
        {errors.password ? (
          <p className="text-sm text-destructive" id="password-error">
            {errors.password.message}
          </p>
        ) : null}
      </div>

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
        className={styles.submitButton}
        disabled={isSubmitting}
        type="submit"
        variant="ghost"
      >
        <span>{isSubmitting ? "Memeriksa akun…" : "Masuk ke Yuupz"}</span>
        {isSubmitting ? (
          <LoaderCircle
            aria-hidden="true"
            className="size-[18px] animate-spin motion-reduce:animate-none"
          />
        ) : (
          <ArrowRight aria-hidden="true" className="size-[18px]" />
        )}
      </Button>

      <p className={styles.helperText}>
        Belum memiliki akun? Minta administrator sekolah menyiapkannya untukmu.
      </p>
    </form>
  );
}
