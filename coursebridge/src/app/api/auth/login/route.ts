import { NextResponse } from "next/server";
import { authenticate, startSession } from "@/server/auth.ts";

export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Cross-site request rejected." } }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Enter your email and password." } }, { status: 400 });
  const person = await authenticate(email, password);
  if (!person) return NextResponse.json({ error: { code: "INVALID_TOKEN", message: "That email and password do not match a CourseBridge account." } }, { status: 401 });
  await startSession(person.id);
  return NextResponse.json({ role: person.role }, { headers: { "Cache-Control": "no-store" } });
}
