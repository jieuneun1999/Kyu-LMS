import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { regenerateJoinCode } from "@/server/teacher.ts";

export const POST = sessionRoute<{ courseId: string }>("teacher", async (_req, t, p) => ok({ course: await regenerateJoinCode(t.id, uuidParam(p.courseId)) }));
