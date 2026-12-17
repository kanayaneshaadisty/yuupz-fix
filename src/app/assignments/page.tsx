import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { TeacherAssignmentsWorkspace } from "@/features/assignments/components/teacher-assignments-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = {
  title: "Tugas | Yuupz LMS",
  description: "Kelola dan tinjau tugas pembelajaran pada course sekolah.",
};

export default async function AssignmentsPage() {
  const actor = await requireActor();
  if (actor.role === "student") redirect("/student/assignments");
  if (actor.role !== "teacher") redirect("/dashboard");

  return (
    <WorkspaceShell actor={actor}>
      <TeacherAssignmentsWorkspace actorRole={actor.role} />
    </WorkspaceShell>
  );
}
