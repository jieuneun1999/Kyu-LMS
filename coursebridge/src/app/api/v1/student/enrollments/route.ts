import { ok, readJson, sessionRoute } from "@/server/api.ts";
import { joinClass } from "@/server/student.ts";

export const POST = sessionRoute<object>("student", async (req, person) => {
  const body = await readJson(req);
  return ok({ course: await joinClass(person.id, String(body.joinCode ?? "").trim().toUpperCase()) }, 201);
});
