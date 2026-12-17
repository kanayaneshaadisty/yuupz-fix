import { Suspense } from "react";
import { redirect } from "next/navigation";

import { RouteLoading } from "@/components/route-loading";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { LeadershipNotesWorkspace } from "@/features/leadership-notes/components/leadership-notes-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata = { title: "Tindak Lanjut | Yuupz LMS" };

export default function CurriculumFollowUpsPage() {
  return (
    <Suspense fallback={<RouteLoading label="Memeriksa akun." />}>
      <AuthenticatedCurriculumFollowUpsPage />
    </Suspense>
  );
}

async function AuthenticatedCurriculumFollowUpsPage() {
  const actor = await requireActor();
  if (actor.role !== "curriculum_coordinator") redirect("/dashboard");
  return (
    <WorkspaceShell actor={actor}>
      <LeadershipNotesWorkspace role="curriculum_coordinator" ownerKey={actor.id} />
    </WorkspaceShell>
  );
}
