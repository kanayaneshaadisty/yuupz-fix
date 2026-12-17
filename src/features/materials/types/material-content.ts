export type MaterialContentBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "bullet_list" | "ordered_list"; items: string[] }
  | { type: "quote"; text: string }
  | { type: "link"; label: string; href: string }
  | { type: "image"; attachment_id: string; alt: string; caption: string }
  | { type: "divider" };

export type MaterialContentDocument = { version: 1; blocks: MaterialContentBlock[] };

export const EMPTY_MATERIAL_CONTENT: MaterialContentDocument = {
  version: 1,
  blocks: [{ type: "paragraph", text: "" }],
};
