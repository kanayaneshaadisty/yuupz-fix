"use client";

import { LogOut, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setError(null);
    setIsSigningOut(true);

    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });

      if (!response.ok) {
        setError("Belum bisa keluar. Coba lagi sebentar.");
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setError("Koneksi terputus. Kamu masih berada di akun ini.");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="flex w-full flex-col items-center">
      <Button
        className="min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:bg-destructive/10 focus-visible:text-destructive"
        disabled={isSigningOut}
        onClick={signOut}
        type="button"
        variant="ghost"
      >
        {isSigningOut ? (
          <LoaderCircle
            aria-hidden="true"
            className="size-4 animate-spin motion-reduce:animate-none"
          />
        ) : (
          <LogOut aria-hidden="true" className="size-4" />
        )}
        <span className="inline">{isSigningOut ? "Keluar…" : "Keluar"}</span>
      </Button>
      {error ? (
        <span
          aria-live="polite"
          className="max-w-48 text-center text-xs text-destructive"
          role="alert"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}
