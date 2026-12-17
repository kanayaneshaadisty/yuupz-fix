import { Suspense } from "react";
import { redirect } from "next/navigation";

import { RouteLoading } from "@/components/route-loading";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { LeadershipNotesWorkspace } from "@/features/leadership-notes/components/leadership-notes-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata = { title: "Catatan Evaluasi | Yuupz LMS" };

export default function HeadmasterEvaluationsPage() {
  return (
    <Suspense fallback={<RouteLoading label="Memeriksa akun." />}>
      <AuthenticatedHeadmasterEvaluationsPage />
    </Suspense>
  );
}

async function AuthenticatedHeadmasterEvaluationsPage() {
  const actor = await requireActor();
  if (actor.role !== "headmaster") redirect("/dashboard");
  return (
    <WorkspaceShell actor={actor}>
      <LeadershipNotesWorkspace role="headmaster" ownerKey={actor.id} />
    </WorkspaceShell>
  );
}
