import { ok, readJson, sessionRoute } from "@/server/api.ts";
import { createCourse, listCourses } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => {
  const status = new URL(req.url).searchParams.get("status") ?? undefined;
  return ok({ courses: await listCourses(t.id, status === "active" || status === "archived" ? status : undefined) });
});
export const POST = sessionRoute<object>("teacher", async (req, t) => ok({ course: await createCourse(t.id, await readJson(req)) }, 201));
