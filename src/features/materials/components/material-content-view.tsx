import Image from "next/image";

import type { MaterialContentDocument } from "@/features/materials/types/material-content";
import { legacyMaterialContent } from "@/features/materials/lib/material-content-model";

export function MaterialContentView({
  materialId,
  content,
  document,
}: {
  materialId: string;
  content: string;
  document?: MaterialContentDocument;
}) {
  const source = document ?? legacyMaterialContent(content);

  return (
    <div className="space-y-4 text-sm leading-7 text-foreground">
      {source.blocks.map((block, index) => {
        const key = `${block.type}-${index}`;
        switch (block.type) {
          case "paragraph":
            return block.text ? (
              <p key={key} className="whitespace-pre-wrap">
                {block.text}
              </p>
            ) : null;
          case "heading":
            return block.level === 2 ? (
              <h2 key={key} className="pt-2 text-lg font-semibold leading-7 tracking-tight">
                {block.text}
              </h2>
            ) : (
              <h3 key={key} className="pt-1 text-base font-semibold leading-6">
                {block.text}
              </h3>
            );
          case "bullet_list":
            return (
              <ul key={key} className="list-disc space-y-1 pl-5 marker:text-primary">
                {block.items.filter(Boolean).map((item, itemIndex) => (
                  <li key={`${itemIndex}-${item}`}>{item}</li>
                ))}
              </ul>
            );
          case "ordered_list":
            return (
              <ol
                key={key}
                className="list-decimal space-y-1 pl-5 marker:font-semibold marker:text-primary"
              >
                {block.items.filter(Boolean).map((item, itemIndex) => (
                  <li key={`${itemIndex}-${item}`}>{item}</li>
                ))}
              </ol>
            );
          case "quote":
            return (
              <blockquote
                key={key}
                className="border-l-2 border-primary/50 pl-4 text-muted-foreground"
              >
                {block.text}
              </blockquote>
            );
          case "link":
            return (
              <p key={key}>
                <a
                  href={block.href}
                  target={isExternal(block.href) ? "_blank" : undefined}
                  rel={isExternal(block.href) ? "noopener noreferrer" : undefined}
                  className="font-medium text-primary underline decoration-primary/35 underline-offset-4 hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  {block.label}
                </a>
              </p>
            );
          case "image":
            return (
              <figure key={key} className="space-y-2">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-muted">
                  <Image
                    src={`/api/materials/${encodeURIComponent(materialId)}/attachments/${encodeURIComponent(block.attachment_id)}`}
                    alt={block.alt}
                    fill
                    unoptimized
                    sizes="(max-width: 768px) 100vw, 720px"
                    className="object-contain"
                  />
                </div>
                {block.caption ? (
                  <figcaption className="text-center text-xs text-muted-foreground">
                    {block.caption}
                  </figcaption>
                ) : null}
              </figure>
            );
          case "divider":
            return <hr key={key} className="border-border" />;
        }
      })}
    </div>
  );
}

function isExternal(href: string): boolean {
  return /^https?:\/\//iu.test(href);
}
