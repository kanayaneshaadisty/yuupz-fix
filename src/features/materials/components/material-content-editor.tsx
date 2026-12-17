"use client";

import {
  ArrowDown,
  ArrowUp,
  Heading2,
  ImagePlus,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import type {
  MaterialContentBlock,
  MaterialContentDocument,
} from "@/features/materials/types/material-content";
import type { MaterialAttachment } from "@/features/materials/types/material";

const toolbar = [
  { type: "paragraph", label: "Paragraf", icon: Pilcrow },
  { type: "heading", label: "Judul", icon: Heading2 },
  { type: "bullet_list", label: "Daftar", icon: List },
  { type: "ordered_list", label: "Langkah", icon: ListOrdered },
  { type: "quote", label: "Kutipan", icon: Quote },
  { type: "link", label: "Tautan", icon: Link2 },
  { type: "divider", label: "Pemisah", icon: Minus },
] as const;

export function MaterialContentEditor({
  value,
  attachments,
  onChange,
}: {
  value: MaterialContentDocument;
  attachments: MaterialAttachment[];
  onChange: (value: MaterialContentDocument) => void;
}) {
  const images = attachments.filter((attachment) =>
    attachment.content_type.startsWith("image/"),
  );

  function replace(index: number, block: MaterialContentBlock) {
    onChange({
      ...value,
      blocks: value.blocks.map((item, current) => (current === index ? block : item)),
    });
  }

  function add(type: (typeof toolbar)[number]["type"] | "image") {
    let block: MaterialContentBlock;
    switch (type) {
      case "paragraph":
        block = { type, text: "" };
        break;
      case "heading":
        block = { type, level: 2, text: "" };
        break;
      case "bullet_list":
      case "ordered_list":
        block = { type, items: [""] };
        break;
      case "quote":
        block = { type, text: "" };
        break;
      case "link":
        block = { type, label: "", href: "" };
        break;
      case "image": {
        const firstImage = images[0];
        if (!firstImage) return;
        block = { type, attachment_id: firstImage.id, alt: "", caption: "" };
        break;
      }
      case "divider":
        block = { type };
        break;
    }
    onChange({ ...value, blocks: [...value.blocks, block] });
  }

  function move(index: number, offset: -1 | 1) {
    const next = index + offset;
    if (next < 0 || next >= value.blocks.length) return;
    const blocks = [...value.blocks];
    [blocks[index], blocks[next]] = [blocks[next]!, blocks[index]!];
    onChange({ ...value, blocks });
  }

  function remove(index: number) {
    const blocks = value.blocks.filter((_, current) => current !== index);
    onChange({ ...value, blocks: blocks.length ? blocks : [{ type: "paragraph", text: "" }] });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-muted/30 p-2">
        {toolbar.map(({ type, label, icon: Icon }) => (
          <Button
            key={type}
            type="button"
            size="sm"
            variant="outline"
            disabled={value.blocks.length >= 150}
            onClick={() => add(type)}
          >
            <Icon aria-hidden="true" /> {label}
          </Button>
        ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!images.length || value.blocks.length >= 150}
          onClick={() => add("image")}
          title={
            images.length
              ? "Sisipkan gambar yang sudah diunggah"
              : "Unggah gambar lalu simpan draft untuk menyisipkannya"
          }
        >
          <ImagePlus aria-hidden="true" /> Gambar
        </Button>
      </div>

      {!images.length ? (
        <p className="text-xs leading-5 text-muted-foreground">
          Untuk menyisipkan gambar: pilih file JPG/PNG, simpan draft, lalu buka materi ini lagi.
        </p>
      ) : null}

      <div className="space-y-2.5">
        {value.blocks.map((block, index) => (
          <section
            key={`${block.type}-${index}`}
            className="rounded-xl border border-border bg-background p-3 sm:p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-muted-foreground">
                {blockLabel(block.type)}
              </p>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Geser blok ke atas"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Geser blok ke bawah"
                  disabled={index === value.blocks.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Hapus blok ${index + 1}`}
                  onClick={() => remove(index)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </div>

            {block.type === "paragraph" || block.type === "quote" ? (
              <Textarea
                aria-label={`${blockLabel(block.type)} ${index + 1}`}
                value={block.text}
                onChange={(event) =>
                  replace(index, { ...block, text: event.currentTarget.value })
                }
                rows={block.type === "quote" ? 2 : 4}
                maxLength={12000}
                placeholder={
                  block.type === "quote"
                    ? "Tulis kutipan atau poin penting…"
                    : "Tulis penjelasan dengan bahasa yang mudah dipahami…"
                }
                className="resize-y leading-6"
              />
            ) : null}

            {block.type === "heading" ? (
              <div className="space-y-2">
                <Label htmlFor={`material-heading-level-${index}`}>Tingkat judul</Label>
                <SelectField
                  variant="form"
                  id={`material-heading-level-${index}`}
                  value={String(block.level)}
                  onValueChange={(level) =>
                    replace(index, { ...block, level: Number(level) as 2 | 3 })
                  }
                  ariaLabel={`Tingkat judul ${index + 1}`}
                  placeholder="Pilih tingkat judul"
                  options={[
                    { value: "2", label: "Judul bagian" },
                    { value: "3", label: "Subjudul" },
                  ]}
                />
                <Input
                  aria-label={`Teks judul ${index + 1}`}
                  value={block.text}
                  onChange={(event) =>
                    replace(index, { ...block, text: event.currentTarget.value })
                  }
                  maxLength={1000}
                  placeholder="Contoh: Langkah penyelesaian"
                />
              </div>
            ) : null}

            {block.type === "bullet_list" || block.type === "ordered_list" ? (
              <Textarea
                aria-label={`${blockLabel(block.type)} ${index + 1}`}
                value={block.items.join("\n")}
                onChange={(event) =>
                  replace(index, {
                    ...block,
                    items: event.currentTarget.value.split("\n").slice(0, 100),
                  })
                }
                rows={Math.min(6, Math.max(3, block.items.length))}
                maxLength={12000}
                placeholder="Satu poin pada setiap baris"
                className="resize-y leading-6"
              />
            ) : null}

            {block.type === "link" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  aria-label={`Teks tautan ${index + 1}`}
                  value={block.label}
                  onChange={(event) =>
                    replace(index, { ...block, label: event.currentTarget.value })
                  }
                  maxLength={500}
                  placeholder="Teks yang terlihat"
                />
                <Input
                  aria-label={`Alamat tautan ${index + 1}`}
                  value={block.href}
                  onChange={(event) =>
                    replace(index, { ...block, href: event.currentTarget.value })
                  }
                  maxLength={2048}
                  placeholder="https://… atau /halaman"
                  inputMode="url"
                />
              </div>
            ) : null}

            {block.type === "image" ? (
              <div className="space-y-2">
                <Label htmlFor={`material-image-${index}`}>Pilih lampiran gambar</Label>
                <SelectField
                  variant="form"
                  id={`material-image-${index}`}
                  value={block.attachment_id}
                  onValueChange={(attachment_id) => replace(index, { ...block, attachment_id })}
                  ariaLabel={`Gambar ${index + 1}`}
                  placeholder="Pilih gambar"
                  options={images.map((image) => ({ value: image.id, label: image.file_name }))}
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    aria-label={`Deskripsi gambar ${index + 1}`}
                    value={block.alt}
                    onChange={(event) =>
                      replace(index, { ...block, alt: event.currentTarget.value })
                    }
                    maxLength={500}
                    placeholder="Deskripsi gambar untuk aksesibilitas"
                  />
                  <Input
                    aria-label={`Caption gambar ${index + 1}`}
                    value={block.caption}
                    onChange={(event) =>
                      replace(index, { ...block, caption: event.currentTarget.value })
                    }
                    maxLength={500}
                    placeholder="Caption (opsional)"
                  />
                </div>
              </div>
            ) : null}

            {block.type === "divider" ? <hr className="border-border" /> : null}
          </section>
        ))}
      </div>
    </div>
  );
}

function blockLabel(type: MaterialContentBlock["type"]): string {
  const labels: Record<MaterialContentBlock["type"], string> = {
    paragraph: "Paragraf",
    heading: "Judul",
    bullet_list: "Daftar poin",
    ordered_list: "Langkah berurutan",
    quote: "Kutipan",
    link: "Tautan",
    image: "Gambar",
    divider: "Pemisah",
  };
  return labels[type];
}
