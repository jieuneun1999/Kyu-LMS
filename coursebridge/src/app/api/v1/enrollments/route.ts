import { okProvider, readJson, studentRoute } from "../../../../server/api.ts";
import { joinClass } from "../../../../server/student.ts";

/** Kyu joins a class for the token's own student. The body never names a student; identity comes only from the token. */
export const POST = studentRoute<object>("enrollments.write", async (req, ctx) => {
  const body = await readJson(req);
  const result = await joinClass(ctx.studentId, String(body.joinCode ?? "").trim().toUpperCase());
  return okProvider(result, result.alreadyEnrolled ? 200 : 201);
});
