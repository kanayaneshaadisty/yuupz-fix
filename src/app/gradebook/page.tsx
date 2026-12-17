import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RouteLoading } from "@/components/route-loading";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { TeacherGradebookWorkspace } from "@/features/analytics/components/role-foundation-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = {
  title: "Kelas Saya | Yuupz LMS",
  description: "Lihat kelas yang diampu, siswa terdaftar, tugas, dan nilai course.",
};

export default function GradebookPage() {
  return (
    <Suspense fallback={<RouteLoading label="Memuat Kelas Saya." />}>
      <AuthenticatedGradebook />
    </Suspense>
  );
}

async function AuthenticatedGradebook() {
  const actor = await requireActor();
  if (actor.role !== "teacher") redirect("/dashboard");

  return (
    <WorkspaceShell actor={actor}>
      <TeacherGradebookWorkspace name={actor.name} />
    </WorkspaceShell>
  );
}
