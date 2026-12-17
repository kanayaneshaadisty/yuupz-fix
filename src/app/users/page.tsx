import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { UserDirectory } from "@/features/users/components/user-directory";
import { createableUserRoles, visibleUserRoles } from "@/server/users/user-permissions";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = {
  title: "Pengguna | Yuupz LMS",
  description: "Kelola akun sekolah sesuai role dan cakupan akses.",
};

export default async function UsersPage() {
  const actor = await requireActor();
  const visibleRoles = visibleUserRoles(actor.role);

  if (!visibleRoles.length) redirect("/dashboard");

  return (
    <WorkspaceShell actor={actor}>
      <UserDirectory
        actorId={actor.id}
        visibleRoles={visibleRoles}
        createRoles={createableUserRoles(actor.role)}
      />
    </WorkspaceShell>
  );
}
