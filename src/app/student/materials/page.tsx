import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { StudentMaterialsWorkspace } from "@/features/materials/components/student-materials-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = {
  title: "Materi pembelajaran | Yuupz LMS",
  description: "Pelajari materi dari course yang kamu ikuti dan catat progress belajar.",
};

export default async function StudentMaterialsPage() {
  const actor = await requireActor();
  if (actor.role !== "student") redirect("/materials");

  return (
    <WorkspaceShell actor={actor}>
      <StudentMaterialsWorkspace />
    </WorkspaceShell>
  );
}
