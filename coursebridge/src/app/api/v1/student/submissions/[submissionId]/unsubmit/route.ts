import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { unsubmit } from "@/server/student.ts";

export const POST = studentRoute<{ submissionId: string }>("submissions.write", async (_req, ctx, p) => okProvider({ submission: await unsubmit(ctx.studentId, uuidParam(p.submissionId)) }));
