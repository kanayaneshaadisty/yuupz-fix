"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BookOpenText,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  Clock3,
  FileQuestion,
  LayoutDashboard,
  Menu,
  Megaphone,
  School2,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { YuupzBrand } from "@/components/brand/yuupz-brand";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ROLE_LABELS, type Role } from "@/domain/identity/roles";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { Actor } from "@/server/auth/get-actor";

type NavigationItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};
type NavigationGroup = {
  label?: string;
  items: NavigationItem[];
};

const ROLE_NAVIGATION: Record<Role, NavigationGroup[]> = {
  admin: [
    {
      label: "Ruang kerja",
      items: [
        { href: "/dashboard", label: "Beranda", icon: LayoutDashboard },
        { href: "/learning-calendar", label: "Kalender belajar", icon: CalendarDays },
      ],
    },
    {
      label: "Pengelolaan",
      items: [
        { href: "/academics", label: "Akademik", icon: School2 },
        { href: "/users", label: "Pengguna", icon: UsersRound },
      ],
    },
  ],
  teacher: [
    {
      items: [
        { href: "/dashboard", label: "Beranda", icon: LayoutDashboard },
        { href: "/learning-calendar", label: "Kalender belajar", icon: CalendarDays },
        { href: "/materials", label: "Materi", icon: BookOpenText },
        { href: "/assignments", label: "Tugas", icon: ClipboardList },
        { href: "/gradebook", label: "Kelas Saya", icon: School2 },
        { href: "/practice", label: "Kuis latihan", icon: FileQuestion },
        { href: "/online-exams", label: "Ujian online", icon: Clock3 },
        { href: "/announcements", label: "Pengumuman", icon: Megaphone },
        { href: "/learning-insights", label: "Progres belajar", icon: ChartNoAxesCombined },
      ],
    },
  ],
  student: [
    {
      label: "Ruang kerja",
      items: [
        { href: "/dashboard", label: "Beranda", icon: LayoutDashboard },
        { href: "/learning-calendar", label: "Kalender belajar", icon: CalendarDays },
      ],
    },
    {
      label: "Belajar",
      items: [
        { href: "/student/materials", label: "Materi", icon: BookOpenText },
        { href: "/student/assignments", label: "Tugas", icon: ClipboardList },
        { href: "/student/practice", label: "Kuis latihan", icon: FileQuestion },
        { href: "/student/online-exams", label: "Ujian online", icon: Clock3 },
        { href: "/announcements", label: "Pengumuman", icon: Megaphone },
      ],
    },
  ],
  headmaster: [
    {
      label: "Ruang kerja",
      items: [
        { href: "/dashboard", label: "Beranda", icon: LayoutDashboard },
        {
          href: "/headmaster/summary",
          label: "Ringkasan nilai tugas",
          icon: ChartNoAxesCombined,
        },
        { href: "/headmaster/evaluations", label: "Catatan evaluasi", icon: ClipboardList },
      ],
    },
  ],
  curriculum_coordinator: [
    {
      label: "Ruang kerja",
      items: [
        { href: "/dashboard", label: "Beranda", icon: LayoutDashboard },
        { href: "/curriculum/teachers", label: "Daftar Guru", icon: UsersRound },
        {
          href: "/curriculum/grade-report",
          label: "Rekap akademik",
          icon: ChartNoAxesCombined,
        },
        { href: "/curriculum/follow-ups", label: "Tindak lanjut", icon: ClipboardList },
      ],
    },
  ],
};

function isCurrentRoute(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function Navigation({
  groups,
  pathname,
  onNavigate,
}: {
  groups: NavigationGroup[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navigasi utama" className="space-y-6">
      {groups.map((group) => (
        <section
          key={group.label ?? group.items[0]?.href}
          aria-label={group.label || undefined}
        >
          {group.label ? (
            <h2 className="px-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
              {group.label}
            </h2>
          ) : null}
          <ul className={group.label ? "mt-2 space-y-1" : "space-y-1"}>
            {group.items.map((item) => {
              const active = isCurrentRoute(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "relative flex min-h-11 items-center gap-3 rounded-lg bg-secondary px-3 text-sm font-semibold text-secondary-foreground outline-none before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary focus-visible:ring-3 focus-visible:ring-ring/40"
                        : "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
                    }
                  >
                    <Icon aria-hidden="true" className="size-[17px] shrink-0" />
                    <span className="min-w-0 truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link
      href="/dashboard"
      className="inline-flex w-fit items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
    >
      <YuupzBrand size="compact" />
    </Link>
  );
}

function AccountSummary({ actor }: { actor: Actor }) {
  const firstName = actor.name.trim().split(/\s+/)[0] || actor.name;
  const initial = firstName.slice(0, 1).toLocaleUpperCase("id");

  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-sm font-semibold text-secondary-foreground"
      >
        {initial}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-foreground">{firstName}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {ROLE_LABELS[actor.role]}
        </p>
      </div>
    </div>
  );
}

function activePageLabel(groups: NavigationGroup[], pathname: string) {
  const items = groups.flatMap((group) => group.items);
  return items.find((item) => isCurrentRoute(pathname, item.href))?.label ?? "Ruang kerja";
}

export function WorkspaceShell({
  actor,
  children,
}: {
  actor: Actor;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const groups = ROLE_NAVIGATION[actor.role];
  const pageLabel = activePageLabel(groups, pathname);

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <a
        href="#workspace-content"
        className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:not-sr-only focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-md"
      >
        Lewati navigasi
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-card lg:flex">
        <div className="px-5 pb-5 pt-6">
          <Brand />
          <p className="mt-4 text-xs leading-5 text-muted-foreground">Ruang belajar sekolah</p>
        </div>
        <div className="mx-5 border-t border-border" />
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-5">
          <Navigation groups={groups} pathname={pathname} />
        </div>
        <div className="border-t border-border p-4">
          <AccountSummary actor={actor} />
          <div className="mt-3">
            <SignOutButton />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
          <div className="mx-auto flex min-h-16 max-w-[1520px] items-center gap-3 px-4 sm:px-6 xl:px-10">
            <div className="lg:hidden">
              <Sheet open={mobileNavigationOpen} onOpenChange={setMobileNavigationOpen}>
                <SheetTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon"
                      className="min-h-11 min-w-11"
                      aria-label="Buka navigasi"
                    />
                  }
                >
                  <Menu aria-hidden="true" />
                </SheetTrigger>
                <SheetContent
                  side="left"
                  showCloseButton={false}
                  className="w-[min(86vw,20rem)] max-w-[20rem] gap-0 border-r border-border bg-card p-0"
                >
                  <SheetHeader className="border-b border-border px-5 py-5">
                    <Brand />
                    <SheetTitle className="sr-only">Navigasi utama</SheetTitle>
                    <SheetDescription className="text-xs">
                      Pilih area kerja untuk melanjutkan.
                    </SheetDescription>
                  </SheetHeader>
                  <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
                    <Navigation
                      groups={groups}
                      pathname={pathname}
                      onNavigate={() => setMobileNavigationOpen(false)}
                    />
                  </div>
                  <div className="mt-auto space-y-3 border-t border-border p-4">
                    <AccountSummary actor={actor} />
                    <SignOutButton />
                  </div>
                </SheetContent>
              </Sheet>
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {ROLE_LABELS[actor.role]}
              </p>
              <p className="truncate text-sm font-semibold text-foreground">{pageLabel}</p>
            </div>

            <div className="ml-auto hidden items-center gap-3 lg:flex">
              <span className="h-5 border-l border-border" aria-hidden="true" />
              <p className="max-w-48 truncate text-sm font-medium text-muted-foreground">
                {actor.name}
              </p>
            </div>
          </div>
        </header>

        <main
          id="workspace-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1520px] min-w-0 px-4 py-6 outline-none sm:px-6 sm:py-8 xl:px-10 xl:py-9"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
