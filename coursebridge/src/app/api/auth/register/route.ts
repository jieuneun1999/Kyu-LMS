import { NextResponse } from "next/server.js";
import { AuthError, registerStudent, startSession } from "../../../../server/auth.ts";
import { sameHost } from "../../../../server/api.ts";

const NO_STORE = { "Cache-Control": "no-store" };

function clientRateKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const raw = fwd ? fwd.split(",")[0]?.trim() : realIp?.trim();
  return raw || "unknown";
}

export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  if ((site && site !== "same-origin" && site !== "none") || (origin && !sameHost(origin, req))) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "Cross-site request rejected." } },
      { status: 403, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "Send a JSON object." } },
      { status: 400, headers: NO_STORE },
    );
  }

  const input = body as Record<string, unknown>;
  if (input.role !== undefined && input.role !== "student") {
    return NextResponse.json(
      { error: { code: "FORBIDDEN", message: "Self-service registration is available for students only." } },
      { status: 403, headers: NO_STORE },
    );
  }

  try {
    const result = await registerStudent({
      displayName: input.displayName,
      email: input.email,
      password: input.password,
      joinCode: input.joinCode,
      rateKey: clientRateKey(req),
    });
    await startSession(result.person.id);
    return NextResponse.json(
      { role: "student", enrolledCourseCount: result.enrolledCourseCount },
      { status: 201, headers: NO_STORE },
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message, ...(err.fields ? { fields: err.fields } : {}) } },
        { status: err.status, headers: NO_STORE },
      );
    }
    console.error("[coursebridge] register failed (UNAVAILABLE)");
    return NextResponse.json(
      { error: { code: "UNAVAILABLE", message: "CourseBridge could not complete the request." } },
      { status: 503, headers: NO_STORE },
    );
  }
}
