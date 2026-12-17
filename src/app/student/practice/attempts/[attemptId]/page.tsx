import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { PracticeAttemptWorkspace } from "@/features/practice/components/practice-workspaces";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = { title: "Percobaan kuis | Yuupz LMS" };

export default async function PracticeAttemptPage({
  params,
}: PageProps<"/student/practice/attempts/[attemptId]">) {
  const actor = await requireActor();
  if (actor.role !== "student") redirect("/practice");
  const { attemptId } = await params;
  return (
    <WorkspaceShell actor={actor}>
      <PracticeAttemptWorkspace attemptId={attemptId} />
    </WorkspaceShell>
  );
}
