import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RouteLoading } from "@/components/route-loading";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { CourseLearningInsightsWorkspace } from "@/features/analytics/components/course-learning-insights-workspace";
import { requireActor } from "@/server/auth/get-actor";

export const metadata: Metadata = {
  title: "Progres belajar | Yuupz LMS",
  description: "Ringkasan agregat progres materi, tugas, dan kuis latihan per course.",
};

export default function LearningInsightsPage() {
  return (
    <Suspense fallback={<RouteLoading label="Memuat progres belajar…" />}>
      <AuthenticatedLearningInsights />
    </Suspense>
  );
}

async function AuthenticatedLearningInsights() {
  const actor = await requireActor();
  if (actor.role !== "teacher") redirect("/dashboard");

  return (
    <WorkspaceShell actor={actor}>
      <CourseLearningInsightsWorkspace />
    </WorkspaceShell>
  );
}
