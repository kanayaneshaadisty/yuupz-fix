import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { AnnouncementsWorkspace } from "@/features/learning/components/announcements-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = { title: "Pengumuman | Yuupz LMS" };

export default async function AnnouncementsPage() {
  const actor = await requireActor();
  if (actor.role === "admin") redirect("/learning-calendar");
  if (actor.role !== "teacher" && actor.role !== "student") redirect("/dashboard");
  return (
    <WorkspaceShell actor={actor}>
      <AnnouncementsWorkspace actorRole={actor.role} />
    </WorkspaceShell>
  );
}
