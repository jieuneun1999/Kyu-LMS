import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { getCourse } from "@/server/student.ts";

export const GET = studentRoute<{ courseId: string }>("coursework.read", async (_req, ctx, p) => okProvider({ course: await getCourse(ctx.studentId, uuidParam(p.courseId)) }));
