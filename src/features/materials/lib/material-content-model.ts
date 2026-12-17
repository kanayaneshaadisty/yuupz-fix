import type {
  MaterialContentBlock,
  MaterialContentDocument,
} from "@/features/materials/types/material-content";

export function materialContentPlainText(document: MaterialContentDocument): string {
  return document.blocks
    .map((block) => {
      switch (block.type) {
        case "paragraph":
        case "heading":
        case "quote":
          return block.text;
        case "bullet_list":
        case "ordered_list":
          return block.items.join("\n");
        case "link":
          return `${block.label} ${block.href}`;
        case "image":
          return [block.alt, block.caption].filter(Boolean).join(" ");
        case "divider":
          return "";
      }
    })
    .filter(Boolean)
    .join("\n\n");
}

export function legacyMaterialContent(content: string): MaterialContentDocument {
  const paragraphs = content
    .split(/\n{2,}/u)
    .map((text) => text.trim())
    .filter(Boolean);
  return {
    version: 1,
    blocks: paragraphs.length
      ? paragraphs.map((text) => ({ type: "paragraph" as const, text }))
      : [{ type: "paragraph", text: "" }],
  };
}

export function collectMaterialImageIds(document: MaterialContentDocument): string[] {
  return document.blocks.flatMap((block: MaterialContentBlock) =>
    block.type === "image" ? [block.attachment_id] : [],
  );
}
