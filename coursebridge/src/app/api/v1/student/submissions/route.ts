import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { createSubmission, listSubmissions } from "@/server/student.ts";

export const GET = studentRoute<object>("coursework.read", async (req, ctx) => {
  const q = new URL(req.url).searchParams.get("assignmentId");
  return okProvider({ submissions: await listSubmissions(ctx.studentId, q ? uuidParam(q) : undefined) });
});

export const POST = studentRoute<object>("submissions.write", async (req, ctx) => {
  const form = await req.formData().catch(() => null);
  const result = await createSubmission(ctx.studentId, req.headers.get("idempotency-key"), form);
  return okProvider(result.body, result.status);
});
