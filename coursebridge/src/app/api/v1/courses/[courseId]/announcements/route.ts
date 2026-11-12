import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { listAnnouncements } from "@/server/student.ts";

export const GET = studentRoute<{ courseId: string }>("coursework.read", async (_req, ctx, p) => okProvider({ announcements: await listAnnouncements(ctx.studentId, uuidParam(p.courseId)) }));
