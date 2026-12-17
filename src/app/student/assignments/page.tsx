import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { StudentAssignmentsWorkspace } from "@/features/assignments/components/student-assignments-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = {
  title: "Tugas saya | Yuupz LMS",
  description: "Kumpulkan jawaban dan tinjau hasil tugas pembelajaran.",
};

export default async function StudentAssignmentsPage() {
  const actor = await requireActor();
  if (actor.role !== "student") redirect("/assignments");

  return (
    <WorkspaceShell actor={actor}>
      <StudentAssignmentsWorkspace />
    </WorkspaceShell>
  );
}
