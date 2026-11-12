import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { getSubmission } from "@/server/student.ts";

export const GET = studentRoute<{ submissionId: string }>("coursework.read", async (_req, ctx, p) => okProvider({ submission: await getSubmission(ctx.studentId, uuidParam(p.submissionId)) }));
