"use client";

import { useState } from "react";
import {
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { id as indonesianLocale } from "date-fns/locale";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Megaphone,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { Calendar } from "@/components/ui/calendar";
import { useLearningCalendar } from "@/features/learning/hooks/use-learning";
import type { LearningCalendarEvent } from "@/features/learning/types/learning";
import { todayInWib, wibDate, wibTime } from "@/features/learning/lib/calendar-format";

export function LearningCalendarWorkspace() {
  const [selected, setSelected] = useState(() => todayInWib());
  const [month, setMonth] = useState(() => startOfMonth(todayInWib()));
  const from = format(startOfWeek(startOfMonth(month), { weekStartsOn: 1 }), "yyyy-MM-dd");
  const to = format(endOfWeek(endOfMonth(month), { weekStartsOn: 1 }), "yyyy-MM-dd");
  const eventsQuery = useLearningCalendar(from, to);
  const events = eventsQuery.data ?? [];
  const selectedKey = format(selected, "yyyy-MM-dd");
  const selectedEvents = events.filter((event) => wibDate(event.starts_at) === selectedKey);
  const markedDates = events.map((event) => parseISO(wibDate(event.starts_at)));

  function changeMonth(nextMonth: Date) {
    const firstDay = startOfMonth(nextMonth);
    setMonth(firstDay);
    setSelected(firstDay);
  }

  return (
    <div className="space-y-7">
      <WorkspacePageHeader
        eyebrow="Ruang belajar · Agenda"
        title="Kalender belajar"
        description="Pantau tenggat tugas dan pengumuman terjadwal dari course yang dapat kamu akses."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(320px,0.82fr)_minmax(0,1.18fr)]">
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Bulan sebelumnya"
              onClick={() => changeMonth(subMonths(month, 1))}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <h2 className="text-sm font-semibold capitalize">
              {format(month, "MMMM yyyy", { locale: indonesianLocale })}
            </h2>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Bulan berikutnya"
              onClick={() => changeMonth(addMonths(month, 1))}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
          <div className="p-3 sm:p-5">
            <Calendar
              mode="single"
              month={month}
              onMonthChange={changeMonth}
              selected={selected}
              onSelect={(date) => date && setSelected(date)}
              modifiers={{ hasEvent: markedDates }}
              modifiersClassNames={{
                hasEvent:
                  "[&>button]:after:absolute [&>button]:after:bottom-1 [&>button]:after:left-1/2 [&>button]:after:size-1 [&>button]:after:-translate-x-1/2 [&>button]:after:rounded-full [&>button]:after:bg-primary",
              }}
              classNames={{ nav: "hidden" }}
            />
          </div>
          <div className="flex items-center gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-primary" /> Ada agenda pada tanggal ini
          </div>
        </section>
        <section className="min-h-[28rem] overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex flex-col gap-1 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold">Agenda harian</h2>
              <p className="mt-1 text-sm capitalize text-muted-foreground">
                {format(selected, "EEEE, d MMMM yyyy", { locale: indonesianLocale })}
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {selectedEvents.length} agenda
            </span>
          </div>
          {eventsQuery.isLoading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-20 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : null}
          {eventsQuery.isError ? (
            <div className="p-8 text-center">
              <p className="text-sm text-destructive">Agenda belum dapat dimuat.</p>
              <Button
                className="mt-3"
                variant="outline"
                onClick={() => void eventsQuery.refetch()}
              >
                Coba lagi
              </Button>
            </div>
          ) : null}
          {!eventsQuery.isLoading && !eventsQuery.isError && selectedEvents.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <CalendarDays
                aria-hidden="true"
                className="mx-auto size-8 text-muted-foreground/60"
              />
              <h3 className="mt-3 text-sm font-semibold">Belum ada agenda</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Pilih tanggal lain untuk melihat aktivitas pembelajaran.
              </p>
            </div>
          ) : null}
          {selectedEvents.length ? (
            <div className="divide-y divide-border">
              {selectedEvents.map((event) => (
                <AgendaRow key={`${event.kind}-${event.id}`} event={event} />
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function AgendaRow({ event }: { event: LearningCalendarEvent }) {
  const Icon = event.kind === "assignment_due" ? ClipboardList : Megaphone;
  const label = event.kind === "assignment_due" ? "Tenggat tugas" : "Pengumuman";
  return (
    <Link
      href={event.href}
      className="group flex items-start gap-3 p-4 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40 active:bg-muted sm:p-5"
    >
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
            {label}
          </span>
          <span className="text-xs text-muted-foreground">{wibTime(event.starts_at)} WIB</span>
        </span>
        <span className="mt-1 block text-sm font-semibold text-foreground group-hover:text-primary">
          {event.title}
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">{event.course_name}</span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="mt-2 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}
