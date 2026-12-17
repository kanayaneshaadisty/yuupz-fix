import { Suspense } from "react";
import { redirect } from "next/navigation";

import { RouteLoading } from "@/components/route-loading";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { HeadmasterSummaryWorkspace } from "@/features/analytics/components/role-foundation-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata = { title: "Ringkasan Nilai Tugas | Yuupz LMS" };

export default function HeadmasterSummaryPage() {
  return (
    <Suspense fallback={<RouteLoading label="Memeriksa akun." />}>
      <AuthenticatedHeadmasterSummaryPage />
    </Suspense>
  );
}

async function AuthenticatedHeadmasterSummaryPage() {
  const actor = await requireActor();
  if (actor.role !== "headmaster") redirect("/dashboard");
  return (
    <WorkspaceShell actor={actor}>
      <HeadmasterSummaryWorkspace />
    </WorkspaceShell>
  );
}
