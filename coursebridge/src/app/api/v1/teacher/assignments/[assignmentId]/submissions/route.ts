import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { submissionRoster } from "@/server/teacher.ts";

export const GET = sessionRoute<{ assignmentId: string }>("teacher", async (_req, t, p) => ok({ rows: await submissionRoster(t.id, uuidParam(p.assignmentId)) }));
