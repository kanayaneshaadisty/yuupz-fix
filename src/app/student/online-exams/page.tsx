import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { StudentOnlineExamWorkspace } from "@/features/exams/components/online-exam-workspaces";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = { title: "Ujian online | Yuupz LMS" };
export const instant = false;

export default async function StudentOnlineExamsPage() {
  const actor = await requireActor();
  if (actor.role !== "student") redirect("/practice");
  return (
    <WorkspaceShell actor={actor}>
      <StudentOnlineExamWorkspace />
    </WorkspaceShell>
  );
}
