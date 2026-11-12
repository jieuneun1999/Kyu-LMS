import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { createMaterial, listMaterials } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => ok({ materials: await listMaterials(t.id, uuidParam(new URL(req.url).searchParams.get("courseId"))) }));
export const POST = sessionRoute<object>("teacher", async (req, t) => ok({ material: await createMaterial(t.id, req) }, 201));
