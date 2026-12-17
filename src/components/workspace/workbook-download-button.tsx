"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { requestBlobApi } from "@/lib/api-client";

export function WorkbookDownloadButton({
  url,
  fileName,
  label,
  disabled = false,
}: {
  url: string;
  fileName: string;
  label: string;
  disabled?: boolean;
}) {
  const [pending, setPending] = useState(false);

  async function download() {
    setPending(true);
    try {
      const blob = await requestBlobApi(url);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = fileName;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
      toast.success("Workbook berhasil disiapkan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Workbook belum dapat diunduh.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => void download()}
      disabled={disabled || pending}
      aria-busy={pending}
    >
      <Download aria-hidden="true" className="size-4" />
      {pending ? "Menyiapkan file…" : label}
    </Button>
  );
}
