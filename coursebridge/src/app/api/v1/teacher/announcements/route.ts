import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { createAnnouncement, listAnnouncements } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => ok({ announcements: await listAnnouncements(t.id, uuidParam(new URL(req.url).searchParams.get("courseId"))) }));
export const POST = sessionRoute<object>("teacher", async (req, t) => ok({ announcement: await createAnnouncement(t.id, await readJson(req)) }, 201));
