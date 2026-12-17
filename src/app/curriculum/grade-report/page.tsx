import { Suspense } from "react";
import { redirect } from "next/navigation";

import { RouteLoading } from "@/components/route-loading";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { CurriculumGradeReportWorkspace } from "@/features/analytics/components/role-foundation-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata = { title: "Rekap Akademik | Yuupz LMS" };

export default function CurriculumGradeReportPage() {
  return (
    <Suspense fallback={<RouteLoading label="Memeriksa akun." />}>
      <AuthenticatedCurriculumGradeReportPage />
    </Suspense>
  );
}

async function AuthenticatedCurriculumGradeReportPage() {
  const actor = await requireActor();
  if (actor.role !== "curriculum_coordinator") redirect("/dashboard");
  return (
    <WorkspaceShell actor={actor}>
      <CurriculumGradeReportWorkspace />
    </WorkspaceShell>
  );
}
