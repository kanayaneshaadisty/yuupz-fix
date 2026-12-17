"use client";

import { useRef, useState } from "react";
import { ArrowDownToLine, FileSpreadsheet, Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import type { CourseRecord } from "@/features/academics/types/academic";
import { requestApi, requestBlobApi } from "@/lib/api-client";
import { ApiClientError } from "@/lib/api-client";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function LearningWorkbookPanel({
  courses,
  coursesPending,
}: {
  courses: CourseRecord[];
  coursesPending: boolean;
}) {
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [courseId, setCourseId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<"template" | "export" | "import" | null>(null);
  const options = courses.map((course) => ({ value: course.id, label: course.name }));

  async function downloadWorkbook(kind: "template" | "export") {
    if (kind === "export" && !courseId) return;
    setBusy(kind);
    try {
      const path =
        kind === "template"
          ? "/api/learning/workbooks/template"
          : `/api/learning/workbooks/courses/${encodeURIComponent(courseId)}/export`;
      const workbook = await requestBlobApi(path);
      const downloadUrl = URL.createObjectURL(workbook);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download =
        kind === "template" ? "yuupz-learning-template.xlsx" : "yuupz-learning-export.xlsx";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);
      toast.success(
        kind === "template"
          ? "Template workbook berhasil diunduh."
          : "Data course berhasil diekspor.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Workbook belum dapat diunduh.");
    } finally {
      setBusy(null);
    }
  }

  async function importWorkbook() {
    if (!courseId || !file) return;
    setBusy("import");
    try {
      const formData = new FormData();
      formData.set("file", file);
      const result = await requestApi<{
        materials: number;
        assignments: number;
        quizzes: number;
      }>(`/api/learning/workbooks/courses/${encodeURIComponent(courseId)}/import`, {
        method: "POST",
        body: formData,
      });
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["materials"] }),
        queryClient.invalidateQueries({ queryKey: ["assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["practice-quizzes"] }),
      ]);
      toast.success(
        `${result.data.materials} materi, ${result.data.assignments} tugas, dan ${result.data.quizzes} kuis berhasil diimpor sebagai draft.`,
        { duration: 6000 },
      );
    } catch (error) {
      toast.error(
        error instanceof ApiClientError || error instanceof Error
          ? error.message
          : "Workbook belum dapat diimpor.",
        {
          duration: 7000,
        },
      );
    } finally {
      setBusy(null);
    }
  }

  function onFileChange(nextFile?: File) {
    if (!nextFile) {
      setFile(null);
      return;
    }
    if (!nextFile.name.toLocaleLowerCase("en-US").endsWith(".xlsx")) {
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      toast.error("Pilih file workbook dengan format .xlsx.");
      return;
    }
    if (nextFile.size > MAX_FILE_BYTES) {
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      toast.error("Ukuran workbook maksimal 5 MiB.");
      return;
    }
    setFile(nextFile);
  }

  return (
    <section
      aria-labelledby="learning-workbook-title"
      className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <FileSpreadsheet aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <h2
              id="learning-workbook-title"
              className="text-base font-semibold tracking-tight text-foreground"
            >
              Kelola lewat workbook
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-5 text-muted-foreground">
              Unduh template, ekspor isi course, atau impor materi, tugas, dan kuis latihan
              sekaligus. Semua data baru masuk sebagai draft untuk ditinjau.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void downloadWorkbook("template")}
          disabled={busy !== null}
          className="w-full shrink-0 sm:w-auto"
        >
          <ArrowDownToLine aria-hidden="true" />
          {busy === "template" ? "Menyiapkan template…" : "Unduh template"}
        </Button>
      </div>

      <div className="mt-5 grid gap-3 border-t border-border pt-4 md:grid-cols-[minmax(220px,1fr)_auto_minmax(240px,1.1fr)] md:items-end">
        <div className="space-y-1.5">
          <label htmlFor="workbook-course" className="text-xs font-medium text-foreground">
            Course
          </label>
          <SelectField
            id="workbook-course"
            value={courseId}
            onValueChange={setCourseId}
            placeholder={coursesPending ? "Memuat course…" : "Pilih course"}
            options={options}
            disabled={coursesPending || options.length === 0 || busy !== null}
          />
        </div>

        <Button
          type="button"
          variant="secondary"
          onClick={() => void downloadWorkbook("export")}
          disabled={!courseId || busy !== null}
          className="w-full md:w-auto"
        >
          <ArrowDownToLine aria-hidden="true" />
          {busy === "export" ? "Mengekspor…" : "Ekspor course"}
        </Button>

        <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
          <input
            ref={fileInput}
            id="workbook-file"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(event) => onFileChange(event.currentTarget.files?.[0])}
            disabled={busy !== null}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInput.current?.click()}
            disabled={busy !== null}
            className="min-w-0 flex-1 justify-start"
            aria-describedby="workbook-file-help"
          >
            <FileSpreadsheet aria-hidden="true" />
            <span className="truncate text-left">{file?.name ?? "Pilih file .xlsx"}</span>
          </Button>
          <Button
            type="button"
            onClick={() => void importWorkbook()}
            disabled={!courseId || !file || busy !== null}
            className="shrink-0"
          >
            <Upload aria-hidden="true" />
            {busy === "import" ? "Mengimpor…" : "Impor draft"}
          </Button>
        </div>
      </div>
      <p id="workbook-file-help" className="mt-2 text-xs leading-5 text-muted-foreground">
        Maksimal 5 MiB. Jika ada satu data yang tidak valid atau judul bertabrakan, seluruh
        impor dibatalkan.
      </p>
    </section>
  );
}
