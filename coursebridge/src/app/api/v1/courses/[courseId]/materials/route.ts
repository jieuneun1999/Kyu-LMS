import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { listMaterials } from "@/server/student.ts";

export const GET = studentRoute<{ courseId: string }>("materials.read", async (_req, ctx, p) => okProvider({ materials: await listMaterials(ctx.studentId, uuidParam(p.courseId)) }));
