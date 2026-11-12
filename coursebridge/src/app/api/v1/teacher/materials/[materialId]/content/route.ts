import { NextResponse } from "next/server";
import { sessionRoute, uuidParam } from "@/server/api.ts";
import { materialFile } from "@/server/teacher.ts";
import { fileResponse } from "@/server/http.ts";

export const GET = sessionRoute<{ materialId: string }>("teacher", async (_req, t, p) => {
  const c = await materialFile(t.id, uuidParam(p.materialId));
  if (c.kind === "link") return NextResponse.redirect(c.url, 303);
  return fileResponse(c.bytes, c.fileName, c.mimeType, c.sha256);
});
