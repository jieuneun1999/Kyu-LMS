import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { transitionAssignment } from "@/server/teacher.ts";

export const POST = sessionRoute<{ assignmentId: string; transition: string }>("teacher", async (_req, t, p) =>
  ok({ assignment: await transitionAssignment(t.id, uuidParam(p.assignmentId), p.transition) }));
