"use client";

import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { WorkbookDownloadButton } from "@/components/workspace/workbook-download-button";
import { requestApi } from "@/lib/api-client";

export function UserWorkbookActions({
  search,
  role,
  onImported,
}: {
  search: string;
  role: string;
  onImported: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const exportQuery = new URLSearchParams({ workbook: "export", search, role });

  async function importFile(file: File) {
    setPending(true);
    setError("");
    try {
      const formData = new FormData();
      formData.set("file", file);
      const result = await requestApi<{ created_count: number }>("/api/users", {
        method: "POST",
        body: formData,
      });
      toast.success(`${result.data.created_count} akun berhasil dibuat.`);
      onImported();
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "Workbook belum dapat diimpor.";
      setError(message);
      toast.error("Impor gagal. Periksa baris yang ditandai.");
    } finally {
      setPending(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        aria-label="Pilih workbook pengguna untuk diimpor"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void importFile(file);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <WorkbookDownloadButton
          url="/api/users?workbook=template"
          fileName="yuupz-template-pengguna.xlsx"
          label="Template Excel"
        />
        <WorkbookDownloadButton
          url={`/api/users?${exportQuery.toString()}`}
          fileName="yuupz-daftar-pengguna.xlsx"
          label="Ekspor akun"
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={pending}
          aria-busy={pending}
        >
          <FileUp aria-hidden="true" className="size-4" />
          {pending ? "Mengimpor…" : "Impor Excel"}
        </Button>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        Kata sandi sementara wajib di template impor dan tidak pernah dimasukkan ke ekspor.
      </p>
      {error ? (
        <p
          className="whitespace-pre-line rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs leading-5 text-destructive"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
