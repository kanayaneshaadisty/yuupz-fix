import { KeyRound } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { RouteLoading } from "@/components/route-loading";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { requireActor } from "@/server/auth/get-actor";

export default function ChangePasswordPage() {
  return (
    <Suspense fallback={<RouteLoading label="Memeriksa sesi…" />}>
      <AuthenticatedChangePassword />
    </Suspense>
  );
}

async function AuthenticatedChangePassword() {
  const actor = await requireActor({ allowPasswordChange: true });

  if (!actor.mustChangePassword) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
      <section aria-labelledby="change-password-title" className="w-full max-w-[460px]">
        <div className="mb-8 flex items-center justify-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-[14px] bg-primary text-white">
            <KeyRound aria-hidden="true" className="size-[21px]" />
          </span>
          <span className="text-[25px] font-bold tracking-[-0.055em] text-foreground">
            Yuupz
          </span>
        </div>

        <div className="rounded-[22px] border border-border bg-card p-6 shadow-sm sm:p-9">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.11em] text-primary">
            Langkah keamanan akun
          </p>
          <h1
            className="text-[27px] font-semibold leading-tight tracking-[-0.04em] text-foreground"
            id="change-password-title"
          >
            Buat kata sandi baru.
          </h1>
          <p className="mb-7 mt-2.5 text-sm leading-6 text-muted-foreground">
            Akun {actor.username} memakai kata sandi sementara. Perbarui sekarang sebelum
            melanjutkan ke ruang belajar.
          </p>
          <ChangePasswordForm />
        </div>
      </section>
    </main>
  );
}
