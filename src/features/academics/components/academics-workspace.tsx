"use client";

import { useState } from "react";
import { BookOpenText, ListTree, UsersRound } from "lucide-react";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";

import { CourseDirectory } from "@/features/academics/components/course-directory";
import { CourseMembersWorkspace } from "@/features/academics/components/course-members-workspace";
import { AcademicStructureManager } from "@/features/academics/components/academic-structure-manager";

type AcademicView = "courses" | "structure" | "members";

export function AcademicsWorkspace({ canAssignStudents }: { canAssignStudents: boolean }) {
  const [view, setView] = useState<AcademicView>("courses");
  const views: { key: AcademicView; label: string; icon: typeof BookOpenText }[] = [
    { key: "courses", label: "Course", icon: BookOpenText },
    { key: "structure", label: "Kelola struktur", icon: ListTree },
    { key: "members", label: "Anggota", icon: UsersRound },
  ];

  return (
    <div className="space-y-7">
      <WorkspacePageHeader
        eyebrow="Pengaturan sekolah"
        title="Akademik"
        description="Susun tahun ajaran, kelas, mata pelajaran, dan course sebagai dasar pembagian materi, tugas, serta evaluasi."
      />

      <nav
        className="flex w-full gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1 sm:w-fit"
        aria-label="Bagian akademik"
      >
        {views.map((item) => {
          const Icon = item.icon;
          const active = view === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => setView(item.key)}
              className={
                active
                  ? "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg bg-secondary px-3.5 text-sm font-semibold text-secondary-foreground outline-none transition-transform active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-ring/40"
                  : "inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-medium text-muted-foreground outline-none transition-[background-color,color,transform] hover:bg-muted hover:text-foreground active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-ring/40"
              }
            >
              <Icon aria-hidden="true" className="size-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {view === "courses" ? (
        <CourseDirectory onManageStructure={() => setView("structure")} />
      ) : null}
      {view === "structure" ? <AcademicStructureManager /> : null}
      {view === "members" ? (
        <CourseMembersWorkspace canAssignStudents={canAssignStudents} />
      ) : null}
    </div>
  );
}
