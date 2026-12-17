"use client";

import { useState, type FormEvent } from "react";
import { BellRing, ChevronLeft, ChevronRight, PencilLine, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { DatePickerField } from "@/components/ui/date-picker-field";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { TimePickerField } from "@/components/ui/time-picker-field";
import { useAllCourses } from "@/features/academics/hooks/use-academics";
import {
  useAnnouncements,
  usePublishAnnouncement,
  useSaveAnnouncement,
} from "@/features/learning/hooks/use-learning";
import { announcementWriteSchema } from "@/features/learning/schemas/learning-schemas";
import type { AnnouncementRecord } from "@/features/learning/types/learning";
import type { AnnouncementWriteInput } from "@/features/learning/services/learning-service";
import type { Role } from "@/domain/identity/roles";

const PAGE_SIZE = 20;

export function AnnouncementsWorkspace({ actorRole }: { actorRole: Role }) {
  const courses = useAllCourses();
  const canManage = actorRole === "teacher";
  const [courseId, setCourseId] = useState("all");
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<AnnouncementRecord>();
  const announcements = useAnnouncements({
    courseId: courseId === "all" ? undefined : courseId,
    page,
    per_page: PAGE_SIZE,
  });
  const publish = usePublishAnnouncement();
  const courseOptions =
    courses.data?.map((course) => ({ value: course.id, label: course.name })) ?? [];
  const pages = Math.max(1, announcements.data?.meta.total_pages ?? 1);

  async function publishRecord(record: AnnouncementRecord) {
    try {
      await publish.mutateAsync(record.id);
      toast.success("Pengumuman berhasil dipublikasikan.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Pengumuman belum dapat dipublikasikan.",
      );
    }
  }

  return (
    <div className="space-y-7">
      <WorkspacePageHeader
        eyebrow={canManage ? "Ruang mengajar · Informasi" : "Ruang belajar · Informasi"}
        title="Pengumuman"
        description={
          canManage
            ? "Bagikan informasi penting kepada siswa course dan atur waktu publikasinya."
            : "Informasi terbaru dari course yang kamu ikuti."
        }
        actions={
          canManage ? (
            <Button
              className="w-full sm:w-auto"
              onClick={() => {
                setEditing(undefined);
                setEditorOpen(true);
              }}
              disabled={!courseOptions.length}
            >
              <Plus aria-hidden="true" /> Buat pengumuman
            </Button>
          ) : undefined
        }
      />
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.7fr)] sm:p-5">
          <div>
            <h2 className="text-sm font-semibold">Informasi course</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {announcements.data?.meta.total ?? 0} pengumuman ditemukan
            </p>
          </div>
          <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
            <span>Course</span>
            <SelectField
              value={courseId}
              onValueChange={(value) => {
                setCourseId(value);
                setPage(1);
              }}
              placeholder="Semua course"
              options={[{ value: "all", label: "Semua course" }, ...courseOptions]}
            />
          </label>
        </div>
        {announcements.isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : null}
        {announcements.isError ? (
          <div className="px-5 py-9 text-center">
            <p className="text-sm text-destructive">Pengumuman belum dapat dimuat.</p>
            <Button
              className="mt-3"
              variant="outline"
              onClick={() => void announcements.refetch()}
            >
              Coba lagi
            </Button>
          </div>
        ) : null}
        {!announcements.isLoading &&
        !announcements.isError &&
        !announcements.data?.data.length ? (
          <div className="px-5 py-12 text-center">
            <BellRing aria-hidden="true" className="mx-auto size-8 text-muted-foreground/60" />
            <h2 className="mt-3 text-sm font-semibold">Belum ada pengumuman</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Pengumuman yang tersedia untuk role dan course kamu akan muncul di sini.
            </p>
          </div>
        ) : null}
        {announcements.data?.data.length ? (
          <div className="divide-y divide-border">
            {announcements.data.data.map((record) => (
              <article key={record.id} className="p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${record.priority === "important" ? "bg-brand-yellow-soft text-brand-yellow-foreground" : "bg-muted text-muted-foreground"}`}
                      >
                        {record.priority === "important" ? "Penting" : "Informasi"}
                      </span>
                      {record.status === "draft" ? (
                        <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                          Draft
                        </span>
                      ) : null}
                      <span className="text-xs text-muted-foreground">
                        {record.course_name}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-foreground">
                      {record.title}
                    </h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                      {record.body}
                    </p>
                    <p className="mt-3 text-xs text-muted-foreground">
                      {record.scheduled_at
                        ? `Terjadwal ${formatWib(record.scheduled_at)}`
                        : record.published_at
                          ? `Dipublikasikan ${formatWib(record.published_at)}`
                          : "Belum dipublikasikan"}
                    </p>
                  </div>
                  {canManage && record.status === "draft" ? (
                    <div className="flex shrink-0 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditing(record);
                          setEditorOpen(true);
                        }}
                      >
                        <PencilLine aria-hidden="true" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => void publishRecord(record)}
                        disabled={publish.isPending}
                      >
                        <Send aria-hidden="true" /> Publikasikan
                      </Button>
                    </div>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : null}
        {pages > 1 ? (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-5">
            <span className="text-xs text-muted-foreground">
              Halaman {page} dari {pages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                <ChevronLeft aria-hidden="true" /> Sebelumnya
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= pages}
                onClick={() => setPage((value) => value + 1)}
              >
                Berikutnya <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}
      </section>
      {editorOpen ? (
        <AnnouncementEditor
          key={editing?.id ?? "new"}
          courses={courseOptions}
          announcement={editing}
          open
          onOpenChange={(open) => {
            setEditorOpen(open);
            if (!open) setEditing(undefined);
          }}
        />
      ) : null}
    </div>
  );
}

function AnnouncementEditor({
  courses,
  announcement,
  open,
  onOpenChange,
}: {
  courses: { value: string; label: string }[];
  announcement?: AnnouncementRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const save = useSaveAnnouncement();
  const schedule = splitSchedule(announcement?.scheduled_at);
  const [values, setValues] = useState<AnnouncementWriteInput>({
    course_id: announcement?.course_id ?? courses[0]?.value ?? "",
    title: announcement?.title ?? "",
    body: announcement?.body ?? "",
    priority: announcement?.priority ?? "normal",
    scheduled_at: announcement?.scheduled_at ?? null,
  });
  const [date, setDate] = useState(schedule.date);
  const [time, setTime] = useState(schedule.time);
  const [issues, setIssues] = useState<z.ZodIssue[]>([]);
  const fieldIssue = (name: string) => issues.find((issue) => issue.path[0] === name)?.message;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const scheduledAt = date
      ? time
        ? new Date(`${date}T${time}:00+07:00`).toISOString()
        : "invalid"
      : null;
    const parsed = announcementWriteSchema.safeParse({ ...values, scheduled_at: scheduledAt });
    if (!parsed.success) {
      setIssues(parsed.error.issues);
      return;
    }
    try {
      await save.mutateAsync({ id: announcement?.id, input: parsed.data });
      toast.success(announcement ? "Pengumuman diperbarui." : "Draft pengumuman disimpan.");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Pengumuman belum dapat disimpan.");
    }
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !save.isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[min(92dvh,48rem)] max-w-2xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden gap-0 p-0 sm:max-w-2xl">
        <DialogHeaderWithIcon
          icon={BellRing}
          title={announcement ? "Edit pengumuman" : "Pengumuman baru"}
          description="Simpan sebagai draft atau atur waktu publikasi sesuai jadwal course."
          className="border-b border-border px-5 py-4 sm:pl-6 sm:pr-12"
        />
        <form
          id="announcement-editor"
          onSubmit={submit}
          className="min-h-0 min-w-0 overflow-y-auto"
        >
          <div className="grid min-w-0 gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
              Course
              <SelectField
                variant="form"
                value={values.course_id}
                onValueChange={(course_id) =>
                  setValues((current) => ({ ...current, course_id }))
                }
                disabled={Boolean(announcement)}
                invalid={Boolean(fieldIssue("course_id"))}
                placeholder="Pilih course"
                options={courses}
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
              Judul
              <Input
                value={values.title}
                onChange={(event) => {
                  const title = event.currentTarget.value;
                  setValues((current) => ({ ...current, title }));
                }}
                maxLength={180}
                placeholder="Contoh: Jadwal pengumpulan tugas"
                aria-invalid={Boolean(fieldIssue("title"))}
                required
              />
              {fieldIssue("title") ? (
                <span className="text-destructive">{fieldIssue("title")}</span>
              ) : null}
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground sm:col-span-2">
              Isi pengumuman
              <Textarea
                value={values.body}
                onChange={(event) => {
                  const body = event.currentTarget.value;
                  setValues((current) => ({ ...current, body }));
                }}
                maxLength={5000}
                rows={7}
                placeholder="Tulis informasi yang perlu diketahui siswa."
                aria-invalid={Boolean(fieldIssue("body"))}
                required
              />
              {fieldIssue("body") ? (
                <span className="text-destructive">{fieldIssue("body")}</span>
              ) : null}
            </label>
            <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
              Prioritas
              <SelectField
                variant="form"
                value={values.priority}
                onValueChange={(priority) =>
                  setValues((current) => ({
                    ...current,
                    priority: priority as AnnouncementWriteInput["priority"],
                  }))
                }
                placeholder="Pilih prioritas"
                options={[
                  { value: "normal", label: "Informasi" },
                  { value: "important", label: "Penting" },
                ]}
              />
            </label>
            <div className="space-y-1.5 text-xs font-medium text-muted-foreground">
              <span>Jadwalkan (opsional, WIB)</span>
              <DatePickerField
                value={date}
                onValueChange={setDate}
                clearable
                placeholder="Pilih tanggal"
              />
              <TimePickerField
                id="announcement-schedule-time"
                label="Jam publikasi WIB"
                value={time}
                onValueChange={setTime}
                disabled={!date}
                clearable
                variant="form"
              />
              {fieldIssue("scheduled_at") ? (
                <span className="block text-destructive">{fieldIssue("scheduled_at")}</span>
              ) : null}
            </div>
            {issues.length ? (
              <p className="text-xs text-destructive sm:col-span-2" role="alert">
                {issues[0]?.message}
              </p>
            ) : null}
          </div>
          <DialogFooter className="sticky bottom-0 mx-0 mb-0 border-border bg-card/95 backdrop-blur-sm sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={save.isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="announcement-editor"
              disabled={save.isPending || !courses.length}
            >
              {save.isPending ? "Menyimpan…" : "Simpan draft"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function splitSchedule(value?: string | null): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(value))
    .split(" ");
  return { date: parts[0] ?? "", time: parts[1] ?? "" };
}

function formatWib(value: string): string {
  return `${new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))} WIB`;
}
