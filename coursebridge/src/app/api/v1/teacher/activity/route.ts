import { ok, sessionRoute } from "@/server/api.ts";
import { listActivity } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => ok({ activity: await listActivity(t.id, Number(new URL(req.url).searchParams.get("limit") ?? 20)) }));
