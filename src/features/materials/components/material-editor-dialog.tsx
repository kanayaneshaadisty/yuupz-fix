"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";
import { BookOpenText, LoaderCircle, Paperclip, Save, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeaderWithIcon,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import {
  useDeleteMaterialAttachment,
  useSaveMaterial,
  useUploadMaterialAttachment,
} from "@/features/materials/hooks/use-materials";
import { MaterialAttachments } from "@/features/materials/components/material-attachments";
import { MaterialContentEditor } from "@/features/materials/components/material-content-editor";
import { writeMaterialSchema } from "@/features/materials/schemas/material-schemas";
import { MATERIAL_ATTACHMENT_LIMITS } from "@/features/materials/constants/material-limits";
import type { CourseRecord } from "@/features/academics/types/academic";
import type { MaterialAttachment, MaterialRecord } from "@/features/materials/types/material";
import {
  EMPTY_MATERIAL_CONTENT,
  type MaterialContentDocument,
} from "@/features/materials/types/material-content";
import {
  legacyMaterialContent,
  materialContentPlainText,
} from "@/features/materials/lib/material-content-model";

type EditorValues = {
  course_id: string;
  title: string;
  description: string;
  content: string;
  content_json: MaterialContentDocument;
  estimated_minutes: number;
  position: number;
};

const DEFAULT_VALUES: EditorValues = {
  course_id: "",
  title: "",
  description: "",
  content: "",
  content_json: EMPTY_MATERIAL_CONTENT,
  estimated_minutes: 5,
  position: 1,
};

function editorValues(material?: MaterialRecord): EditorValues {
  if (!material) return DEFAULT_VALUES;
  const content_json = material.content_json ?? legacyMaterialContent(material.content);
  return {
    course_id: material.course_id,
    title: material.title,
    description: material.description,
    content: material.content,
    content_json,
    estimated_minutes: material.estimated_minutes ?? 5,
    position: material.position,
  };
}

export function MaterialEditorDialog({
  open,
  onOpenChange,
  courses,
  material,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: CourseRecord[];
  material?: MaterialRecord;
}) {
  const [values, setValues] = useState<EditorValues>(() => editorValues(material));
  const [materialId, setMaterialId] = useState(material?.id);
  const [attachments, setAttachments] = useState<MaterialAttachment[]>(
    material?.attachments ?? [],
  );
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [selectionError, setSelectionError] = useState("");
  const [validationIssues, setValidationIssues] = useState<z.ZodIssue[]>([]);
  const [uploadProgress, setUploadProgress] = useState("");
  const save = useSaveMaterial();
  const upload = useUploadMaterialAttachment();
  const remove = useDeleteMaterialAttachment();
  const busy = save.isPending || upload.isPending || Boolean(uploadProgress);

  function update<K extends keyof EditorValues>(key: K, value: EditorValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setValidationIssues((current) => current.filter((issue) => issue.path[0] !== key));
  }

  function issueFor(field: keyof EditorValues): string | undefined {
    return validationIssues.find((issue) => issue.path[0] === field)?.message;
  }

  function selectFiles(files: File[]) {
    setSelectedFiles(files);
    setUploadProgress("");
    if (files.length + attachments.length > MATERIAL_ATTACHMENT_LIMITS.countPerMaterial) {
      setSelectionError("Satu materi maksimal memiliki 5 lampiran.");
      return;
    }
    if (files.some((file) => file.size > MATERIAL_ATTACHMENT_LIMITS.bytesPerFile)) {
      setSelectionError("Ukuran setiap lampiran maksimal 8 MiB.");
      return;
    }
    const currentBytes = attachments.reduce((total, file) => total + file.size_bytes, 0);
    const pendingBytes = files.reduce((total, file) => total + file.size, 0);
    if (currentBytes + pendingBytes > MATERIAL_ATTACHMENT_LIMITS.bytesPerMaterial) {
      setSelectionError("Total ukuran lampiran satu materi maksimal 20 MiB.");
      return;
    }
    setSelectionError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = writeMaterialSchema.safeParse(values);
    if (!parsed.success) {
      setValidationIssues(parsed.error.issues);
      return;
    }
    if (selectionError) return;

    try {
      const saved = await save.mutateAsync({ id: materialId, input: parsed.data });
      setMaterialId(saved.id);
      setValues((current) => ({ ...current, course_id: saved.course_id }));
      setAttachments(saved.attachments ?? []);
      let remaining = [...selectedFiles];

      for (const [index, file] of selectedFiles.entries()) {
        setUploadProgress(`Mengunggah lampiran ${index + 1} dari ${selectedFiles.length}…`);
        const uploaded = await upload.mutateAsync({ materialId: saved.id, file });
        remaining = remaining.filter((candidate) => candidate !== file);
        setSelectedFiles(remaining);
        setAttachments((current) =>
          current.some((item) => item.id === uploaded.id) ? current : [...current, uploaded],
        );
      }

      const hasImageUpload = selectedFiles.some((file) => /\.(?:jpe?g|png)$/iu.test(file.name));
      toast.success(
        hasImageUpload
          ? "Gambar tersimpan. Sisipkan gambar dari konten materi, lalu simpan lagi."
          : materialId
            ? "Materi berhasil diperbarui."
            : "Draft materi berhasil disimpan.",
      );
      if (!hasImageUpload) onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Materi belum dapat disimpan.");
    } finally {
      setUploadProgress("");
    }
  }

  async function removeAttachment(attachmentId: string) {
    if (!materialId) return;
    if (
      values.content_json.blocks.some(
        (block) => block.type === "image" && block.attachment_id === attachmentId,
      )
    ) {
      toast.error("Hapus gambar dari konten materi sebelum menghapus lampirannya.");
      return;
    }
    try {
      await remove.mutateAsync({ materialId, attachmentId });
      setAttachments((current) => current.filter((item) => item.id !== attachmentId));
      setSelectionError("");
      toast.success("Lampiran berhasil dihapus.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Lampiran belum dapat dihapus.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (busy || remove.isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        showCloseButton={!busy}
        className="max-h-[min(92dvh,54rem)] max-w-3xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden gap-0 p-0 sm:max-w-3xl"
      >
        <DialogHeaderWithIcon
          icon={BookOpenText}
          eyebrow="Pembelajaran · Materi"
          title={materialId ? "Perbarui materi" : "Buat materi baru"}
          description="Simpan sebagai draft terlebih dahulu. Siswa dapat melihat materi dan lampirannya setelah kamu memublikasikannya."
          descriptionClassName="max-w-2xl"
          className="border-b border-border px-5 py-4 sm:px-6"
        />

        <form
          id="material-editor-form"
          onSubmit={submit}
          className="min-h-0 min-w-0 overflow-y-auto"
        >
          <div className="grid min-w-0 gap-x-5 gap-y-4 p-5 sm:grid-cols-2 sm:p-6">
            <Field
              id="material-course"
              label="Course"
              error={issueFor("course_id")}
              className="sm:col-span-2"
            >
              <SelectField
                variant="form"
                id="material-course"
                value={values.course_id}
                onValueChange={(value) => update("course_id", value)}
                placeholder="Pilih course"
                disabled={Boolean(materialId)}
                invalid={Boolean(issueFor("course_id"))}
                options={courses.map((course) => ({ value: course.id, label: course.name }))}
              />
            </Field>

            <Field
              id="material-title"
              label="Judul"
              error={issueFor("title")}
              className="sm:col-span-2"
            >
              <Input
                id="material-title"
                value={values.title}
                onChange={(event) => update("title", event.currentTarget.value)}
                placeholder="Contoh: Persamaan Kuadrat"
                maxLength={180}
                aria-invalid={Boolean(issueFor("title"))}
                required
              />
            </Field>

            <Field
              id="material-description"
              label="Ringkasan"
              hint="Opsional · maksimal 5.000 karakter"
              error={issueFor("description")}
              className="sm:col-span-2"
            >
              <Textarea
                id="material-description"
                value={values.description}
                onChange={(event) => update("description", event.currentTarget.value)}
                placeholder="Ringkasan singkat yang membantu siswa memahami topik materi."
                rows={3}
                maxLength={5000}
                aria-invalid={Boolean(issueFor("description"))}
              />
            </Field>

            <Field
              id="material-content"
              label="Konten materi"
              hint="Susun materi dengan paragraf, judul, daftar, kutipan, tautan, dan gambar lampiran."
              error={issueFor("content_json") ?? issueFor("content")}
              className="sm:col-span-2"
            >
              <MaterialContentEditor
                value={values.content_json}
                attachments={attachments}
                onChange={(content_json) =>
                  setValues((current) => ({
                    ...current,
                    content: materialContentPlainText(content_json),
                    content_json,
                  }))
                }
              />
            </Field>

            <Field
              id="material-estimated-minutes"
              label="Estimasi waktu belajar"
              hint="Menit · maksimal 360"
              error={issueFor("estimated_minutes")}
            >
              <Input
                id="material-estimated-minutes"
                type="number"
                min={1}
                max={360}
                value={values.estimated_minutes}
                onChange={(event) =>
                  update("estimated_minutes", Number(event.currentTarget.value))
                }
                aria-invalid={Boolean(issueFor("estimated_minutes"))}
              />
            </Field>

            <Field id="material-position" label="Urutan materi" error={issueFor("position")}>
              <Input
                id="material-position"
                type="number"
                min={1}
                max={1000}
                value={values.position}
                onChange={(event) => update("position", Number(event.currentTarget.value))}
                aria-invalid={Boolean(issueFor("position"))}
              />
            </Field>

            <Field
              id="material-files"
              label="Lampiran"
              hint="JPG, PNG, PDF, DOCX · 8 MiB per file · maksimal 5 file / 20 MiB"
              className="sm:col-span-2"
            >
              <Input
                id="material-files"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,.docx"
                multiple
                disabled={
                  busy || attachments.length >= MATERIAL_ATTACHMENT_LIMITS.countPerMaterial
                }
                onChange={(event) => {
                  selectFiles(Array.from(event.currentTarget.files ?? []));
                  event.currentTarget.value = "";
                }}
                className="h-auto min-h-11 cursor-pointer py-2 file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:font-medium file:text-secondary-foreground hover:file:bg-secondary/75"
              />
            </Field>

            {selectedFiles.length ? (
              <ul
                className="space-y-1.5 sm:col-span-2"
                aria-label="Lampiran yang menunggu diunggah"
              >
                {selectedFiles.map((file) => (
                  <li
                    key={`${file.name}-${file.lastModified}`}
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    <Paperclip aria-hidden="true" className="size-3.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{file.name}</span>
                    <span className="shrink-0">
                      {(file.size / (1024 * 1024)).toFixed(1)} MiB
                    </span>
                    <button
                      type="button"
                      className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      aria-label={`Hapus pilihan ${file.name}`}
                      onClick={() => selectFiles(selectedFiles.filter((item) => item !== file))}
                    >
                      <X aria-hidden="true" className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {selectionError ? (
              <p
                className="rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3 py-2 text-sm text-brand-coral-foreground sm:col-span-2"
                role="alert"
              >
                {selectionError}
              </p>
            ) : null}
            {uploadProgress ? (
              <p
                className="flex items-center gap-2 text-sm text-primary sm:col-span-2"
                role="status"
              >
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                {uploadProgress}
              </p>
            ) : null}

            {attachments.length ? (
              <div className="sm:col-span-2">
                <MaterialAttachments
                  materialId={materialId ?? ""}
                  attachments={attachments}
                  editable
                  removingId={remove.isPending ? remove.variables?.attachmentId : undefined}
                  onRemove={(attachmentId) => void removeAttachment(attachmentId)}
                />
              </div>
            ) : null}

            {save.error || upload.error || remove.error ? (
              <p
                className="rounded-lg border border-brand-coral-border bg-brand-coral-soft px-3 py-2 text-sm text-brand-coral-foreground sm:col-span-2"
                role="alert"
              >
                {save.error?.message ??
                  upload.error?.message ??
                  remove.error?.message ??
                  "Permintaan belum dapat diproses."}
              </p>
            ) : null}
          </div>

          <DialogFooter className="sticky bottom-0 mx-0 mb-0 border-border bg-card/95 backdrop-blur-sm sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={busy || remove.isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="material-editor-form"
              disabled={
                busy || remove.isPending || Boolean(selectionError) || courses.length === 0
              }
              className="min-w-36"
            >
              {busy ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {busy ? "Menyimpan…" : "Simpan draft"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p className="text-xs leading-5 text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
