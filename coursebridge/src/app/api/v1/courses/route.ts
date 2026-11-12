import { okProvider, studentRoute } from "@/server/api.ts";
import { listCourses } from "@/server/student.ts";

export const GET = studentRoute<object>("coursework.read", async (_req, ctx) => okProvider({ courses: await listCourses(ctx.studentId) }));
