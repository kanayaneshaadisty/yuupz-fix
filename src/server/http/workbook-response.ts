export function workbookAttachmentResponse(fileName: string, data: Buffer): Response {
  const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return new Response(new Uint8Array(data), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeFileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Length": String(data.length),
    },
  });
}
