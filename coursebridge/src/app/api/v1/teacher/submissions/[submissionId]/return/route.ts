import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { returnSubmission } from "@/server/teacher.ts";

export const POST = sessionRoute<{ submissionId: string }>("teacher", async (req, t, p) => ok({ submission: await returnSubmission(t.id, uuidParam(p.submissionId), await readJson(req)) }));
