import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { getAssignment, patchAssignment } from "@/server/teacher.ts";

export const GET = sessionRoute<{ assignmentId: string }>("teacher", async (_req, t, p) => ok({ assignment: await getAssignment(t.id, uuidParam(p.assignmentId)) }));
export const PATCH = sessionRoute<{ assignmentId: string }>("teacher", async (req, t, p) =>
  ok({ assignment: await patchAssignment(t.id, uuidParam(p.assignmentId), req.headers.get("if-match"), await readJson(req)) }));
