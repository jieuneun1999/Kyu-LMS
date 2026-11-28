import { ok, readJson, sessionRoute } from "@/server/api.ts";
import { joinClass } from "@/server/student.ts";

export const POST = sessionRoute<object>("student", async (req, person) => {
  const body = await readJson(req);
  const result = await joinClass(person.id, String(body.joinCode ?? "").trim().toUpperCase());
  return ok(result, result.alreadyEnrolled ? 200 : 201);
});
