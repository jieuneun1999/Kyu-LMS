import "server-only";

/** Authenticated file stream. Never cacheable, always a download, ETag = content SHA-256. */
export function fileResponse(bytes: Uint8Array, fileName: string, mimeType: string, sha256: string | null, extra: Record<string, string> = {}) {
  const safeName = fileName.replace(/["\\\r\n]/g, "_");
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...(sha256 ? { ETag: `"${sha256}"` } : {}),
      ...extra,
    },
  });
}
