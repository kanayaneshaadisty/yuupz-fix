import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { AcademicsWorkspace } from "@/features/academics/components/academics-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = {
  title: "Akademik | Yuupz LMS",
  description: "Kelola tahun ajaran, kelas, mata pelajaran, course, dan keanggotaannya.",
};

const ACADEMIC_MANAGEMENT_ROLES = ["admin"];

export default async function AcademicsPage() {
  const actor = await requireActor();
  if (!ACADEMIC_MANAGEMENT_ROLES.includes(actor.role)) redirect("/dashboard");

  return (
    <WorkspaceShell actor={actor}>
      <AcademicsWorkspace canAssignStudents={true} />
    </WorkspaceShell>
  );
}
