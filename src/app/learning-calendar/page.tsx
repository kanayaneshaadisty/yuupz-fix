import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { LearningCalendarWorkspace } from "@/features/learning/components/learning-calendar-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = { title: "Kalender belajar | Yuupz LMS" };

export default async function LearningCalendarPage() {
  const actor = await requireActor();
  if (actor.role === "headmaster" || actor.role === "curriculum_coordinator") {
    redirect("/dashboard");
  }
  return (
    <WorkspaceShell actor={actor}>
      <LearningCalendarWorkspace />
    </WorkspaceShell>
  );
}
