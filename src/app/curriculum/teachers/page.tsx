import { Suspense } from "react";
import { redirect } from "next/navigation";

import { RouteLoading } from "@/components/route-loading";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { CurriculumTeachersWorkspace } from "@/features/analytics/components/role-foundation-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata = { title: "Daftar Guru | Yuupz LMS" };

export default function CurriculumTeachersPage() {
  return (
    <Suspense fallback={<RouteLoading label="Memeriksa akun." />}>
      <AuthenticatedCurriculumTeachersPage />
    </Suspense>
  );
}

async function AuthenticatedCurriculumTeachersPage() {
  const actor = await requireActor();
  if (actor.role !== "curriculum_coordinator") redirect("/dashboard");
  return (
    <WorkspaceShell actor={actor}>
      <CurriculumTeachersWorkspace />
    </WorkspaceShell>
  );
}
