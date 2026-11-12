import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { unsubmit } from "@/server/student.ts";

export const POST = sessionRoute<{ submissionId: string }>("student", async (_req, person, p) => ok({ submission: await unsubmit(person.id, uuidParam(p.submissionId)) }));
