import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { createAssignment, listAssignments } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => {
  const q = new URL(req.url).searchParams;
  const courseId = q.get("courseId");
  const state = q.get("state");
  return ok({ assignments: await listAssignments(t.id, { courseId: courseId ? uuidParam(courseId) : undefined, state: state && ["draft", "published", "archived"].includes(state) ? state : undefined }) });
});
export const POST = sessionRoute<object>("teacher", async (req, t) => ok({ assignment: await createAssignment(t.id, await readJson(req)) }, 201));
