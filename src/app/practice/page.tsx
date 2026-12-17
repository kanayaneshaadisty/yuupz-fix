import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { PracticeWorkspace } from "@/features/practice/components/practice-workspaces";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = { title: "Kuis latihan | Yuupz LMS" };

export default async function PracticePage() {
  const actor = await requireActor();
  if (actor.role === "student") redirect("/student/practice");
  if (actor.role !== "teacher") redirect("/dashboard");
  return (
    <WorkspaceShell actor={actor}>
      <PracticeWorkspace actorRole={actor.role} />
    </WorkspaceShell>
  );
}
