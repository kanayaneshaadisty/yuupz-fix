import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { StudentOnlineExamAttemptWorkspace } from "@/features/exams/components/online-exam-workspaces";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = { title: "Percobaan ujian | Yuupz LMS" };
export const instant = false;

export default async function StudentOnlineExamAttemptPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const actor = await requireActor();
  if (actor.role !== "student") redirect("/student/online-exams");
  const { attemptId } = await params;
  return (
    <WorkspaceShell actor={actor}>
      <StudentOnlineExamAttemptWorkspace attemptId={attemptId} />
    </WorkspaceShell>
  );
}
