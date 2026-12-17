export const MATERIAL_ATTACHMENT_LIMITS = {
  bytesPerFile: 8 * 1024 * 1024,
  countPerMaterial: 5,
  bytesPerMaterial: 20 * 1024 * 1024,
  imagePixels: 25_000_000,
  fileNameCharacters: 180,
  multipartOverheadBytes: 1024 * 1024,
} as const;

export const MATERIAL_PAGE_SIZE = 20;
