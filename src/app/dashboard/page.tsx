import { Suspense } from "react";

import { RouteLoading } from "@/components/route-loading";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { DashboardWorkspace } from "@/features/analytics/components/dashboard-workspace";
import { TeacherDashboardWorkspace } from "@/features/analytics/components/dashboard-teacher-workspace";
import { RoleFoundationWorkspace } from "@/features/analytics/components/role-foundation-workspace";
import { requireActor } from "@/server/auth/get-actor";

export default function DashboardPage() {
  return (
    <Suspense fallback={<RouteLoading label="Memeriksa akun…" />}>
      <AuthenticatedDashboard />
    </Suspense>
  );
}

async function AuthenticatedDashboard() {
  const actor = await requireActor();
  const dashboard =
    actor.role === "teacher" ? (
      <TeacherDashboardWorkspace name={actor.name} />
    ) : actor.role === "headmaster" || actor.role === "curriculum_coordinator" ? (
      <RoleFoundationWorkspace name={actor.name} role={actor.role} />
    ) : (
      <DashboardWorkspace name={actor.name} role={actor.role} />
    );

  return <WorkspaceShell actor={actor}>{dashboard}</WorkspaceShell>;
}
