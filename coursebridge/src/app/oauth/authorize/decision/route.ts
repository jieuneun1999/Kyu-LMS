import { NextResponse } from "next/server";
import { currentPerson } from "@/server/auth.ts";
import { issueCode, redirectWith, validateAuthorize } from "@/server/oauth.ts";

export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new NextResponse("Cross-site request rejected.", { status: 403 });
  const form = new URLSearchParams(await req.text());
  const v = await validateAuthorize(form);
  if ("error" in v) return new NextResponse(v.description, { status: 400 });
  const person = await currentPerson();
  if (!person || person.role !== "student") return new NextResponse("Sign in as a student.", { status: 401 });
  if (form.get("decision") !== "allow") return NextResponse.redirect(redirectWith(v.redirectUri, { error: "access_denied", state: v.state }), 303);
  const code = await issueCode(v, person.id);
  return NextResponse.redirect(redirectWith(v.redirectUri, { code, state: v.state }), 303);
}
