import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { TeacherOnlineExamWorkspace } from "@/features/exams/components/online-exam-workspaces";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = { title: "Ujian online | Yuupz LMS" };
export const instant = false;

export default async function TeacherOnlineExamsPage() {
  const actor = await requireActor();
  if (actor.role !== "teacher") redirect("/dashboard");
  return (
    <WorkspaceShell actor={actor}>
      <TeacherOnlineExamWorkspace />
    </WorkspaceShell>
  );
}
