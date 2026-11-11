import { NextResponse } from "next/server";
import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { deleteMaterial, patchMaterial } from "@/server/teacher.ts";

export const PATCH = sessionRoute<{ materialId: string }>("teacher", async (req, t, p) => ok({ material: await patchMaterial(t.id, uuidParam(p.materialId), req) }));
export const DELETE = sessionRoute<{ materialId: string }>("teacher", async (_req, t, p) => {
  await deleteMaterial(t.id, uuidParam(p.materialId));
  return new NextResponse(null, { status: 204 });
});
