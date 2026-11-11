import { NextResponse } from "next/server";
import { studentRoute, uuidParam } from "@/server/api.ts";
import { materialContent } from "@/server/student.ts";
import { fileResponse } from "@/server/http.ts";

export const GET = studentRoute<{ materialId: string }>("materials.read", async (_req, ctx, p) => {
  const c = await materialContent(ctx.studentId, uuidParam(p.materialId));
  if (c.kind === "link") return NextResponse.redirect(c.url, 303);
  return fileResponse(c.bytes, c.fileName, c.mimeType, c.sha256, { "X-Material-Version": String(c.version) });
});
