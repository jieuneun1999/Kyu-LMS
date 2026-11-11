import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { listAssignments } from "@/server/student.ts";

export const GET = studentRoute<{ courseId: string }>("coursework.read", async (_req, ctx, p) => okProvider({ assignments: await listAssignments(ctx.studentId, uuidParam(p.courseId)) }));
