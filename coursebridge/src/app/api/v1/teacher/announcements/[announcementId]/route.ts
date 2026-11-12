import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { patchAnnouncement } from "@/server/teacher.ts";

export const PATCH = sessionRoute<{ announcementId: string }>("teacher", async (req, t, p) => ok({ announcement: await patchAnnouncement(t.id, uuidParam(p.announcementId), await readJson(req)) }));
