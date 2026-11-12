import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { getCourse, patchCourse } from "@/server/teacher.ts";

export const GET = sessionRoute<{ courseId: string }>("teacher", async (_req, t, p) => ok(await getCourse(t.id, uuidParam(p.courseId))));
export const PATCH = sessionRoute<{ courseId: string }>("teacher", async (req, t, p) => ok({ course: await patchCourse(t.id, uuidParam(p.courseId), await readJson(req)) }));
