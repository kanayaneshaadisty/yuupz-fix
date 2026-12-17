import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { TeacherMaterialsWorkspace } from "@/features/materials/components/teacher-materials-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = {
  title: "Materi pembelajaran | Yuupz LMS",
  description: "Kelola dan tinjau materi pembelajaran pada course sekolah.",
};

export default async function MaterialsPage() {
  const actor = await requireActor();
  if (actor.role === "student") redirect("/student/materials");
  if (actor.role !== "teacher") redirect("/dashboard");

  return (
    <WorkspaceShell actor={actor}>
      <TeacherMaterialsWorkspace actorRole={actor.role} />
    </WorkspaceShell>
  );
}
