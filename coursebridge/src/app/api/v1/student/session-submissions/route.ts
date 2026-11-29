import { NextResponse } from "next/server";
import { ok, sessionRoute } from "@/server/api.ts";
import { createSubmission } from "@/server/student.ts";

// The Simulated Microsoft Teams student UI turns in with its own session (same idempotent path Kyu uses with a token).
export const POST = sessionRoute<object>("student", async (req, person): Promise<NextResponse> => {
  const form = await req.formData().catch(() => null);
  const result = await createSubmission(person.id, req.headers.get("idempotency-key"), form);
  return ok(result.body, result.status);
});
