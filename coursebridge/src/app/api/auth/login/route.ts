import { NextResponse } from "next/server";
import { ApiError } from "@/server/api.ts";
import { authenticate, clientRateKey, loginThrottled, startSession } from "@/server/auth.ts";
import { joinClass } from "@/server/student.ts";

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (code: string, message: string, status: number) => NextResponse.json({ error: { code, message } }, { status, headers: NO_STORE });

type Enrollment =
  | { status: "joined" | "already_enrolled"; courseTitle: string }
  | { status: "invalid_code" | "rate_limited"; message: string };

/** Signs in; an optional class code is tried only after the password is verified and never undoes a valid sign-in. */
export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return fail("VALIDATION_FAILED", "Cross-site request rejected.", 403);
  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  const joinCode = typeof body.joinCode === "string" ? body.joinCode.trim().toUpperCase() : "";
  if (!email || !password) return fail("VALIDATION_FAILED", "Enter your email and password.", 400);
  if (await loginThrottled(email, clientRateKey(req))) return fail("RATE_LIMITED", "Too many sign-in attempts. Wait a few minutes and try again.", 429);
  const person = await authenticate(email, password);
  if (!person) return fail("INVALID_TOKEN", "That email and password do not match a Simulated Microsoft Teams account.", 401);
  await startSession(person.id);

  let enrollment: Enrollment | undefined;
  if (joinCode && person.role === "student") {
    try {
      const joined = await joinClass(person.id, joinCode);
      enrollment = { status: joined.alreadyEnrolled ? "already_enrolled" : "joined", courseTitle: joined.course.title };
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      enrollment = err.code === "RATE_LIMITED"
        ? { status: "rate_limited", message: err.message }
        : { status: "invalid_code", message: err.message };
    }
  }
  return NextResponse.json({ role: person.role, ...(enrollment ? { enrollment } : {}) }, { headers: NO_STORE });
}
