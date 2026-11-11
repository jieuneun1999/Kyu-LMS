import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { getAssignment } from "@/server/student.ts";

export const GET = studentRoute<{ assignmentId: string }>("coursework.read", async (_req, ctx, p) => okProvider(await getAssignment(ctx.studentId, uuidParam(p.assignmentId))));
