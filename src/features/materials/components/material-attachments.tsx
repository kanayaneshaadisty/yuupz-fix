import { FileText, Image as ImageIcon, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { MaterialAttachment } from "@/features/materials/types/material";

export function MaterialAttachments({
  materialId,
  attachments,
  editable = false,
  removingId,
  onRemove,
}: {
  materialId: string;
  attachments: MaterialAttachment[];
  editable?: boolean;
  removingId?: string;
  onRemove?: (attachmentId: string) => void;
}) {
  if (!attachments.length) return null;

  return (
    <section aria-label="Lampiran materi" className="space-y-2">
      <h3 className="text-xs font-semibold text-muted-foreground">
        Lampiran · {attachments.length}
      </h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {attachments.map((attachment) => {
          const isImage = attachment.content_type.startsWith("image/");
          const Icon = isImage ? ImageIcon : FileText;
          return (
            <li
              key={attachment.id}
              className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background p-2.5 transition-colors hover:border-primary/25 hover:bg-secondary/35"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <a
                href={`/api/materials/${encodeURIComponent(materialId)}/attachments/${encodeURIComponent(attachment.id)}`}
                target={isImage ? "_blank" : undefined}
                rel={isImage ? "noreferrer" : undefined}
                className="min-w-0 flex-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <span className="block truncate text-sm font-medium text-foreground hover:text-primary">
                  {attachment.file_name}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {formatFileSize(attachment.size_bytes)}
                </span>
              </a>
              {editable && onRemove ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Hapus lampiran ${attachment.file_name}`}
                  onClick={() => onRemove(attachment.id)}
                  disabled={removingId === attachment.id}
                  className="shrink-0 text-muted-foreground hover:bg-brand-coral-soft hover:text-brand-coral-foreground"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}
