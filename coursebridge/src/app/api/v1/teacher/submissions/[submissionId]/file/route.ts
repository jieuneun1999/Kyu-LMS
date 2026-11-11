import { sessionRoute, uuidParam } from "@/server/api.ts";
import { submissionFile } from "@/server/teacher.ts";
import { fileResponse } from "@/server/http.ts";

export const GET = sessionRoute<{ submissionId: string }>("teacher", async (_req, t, p) => {
  const f = await submissionFile(t.id, uuidParam(p.submissionId));
  return fileResponse(f.bytes, f.fileName, f.mimeType, f.sha256);
});
