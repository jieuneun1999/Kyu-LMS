import { NextRequest, NextResponse } from "next/server";
import { authenticatedStudent } from "@/server/auth/identity";
import { apiError } from "@/server/http";
import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { GoogleConnectionError, validateCallback } from "@/server/integrations/google-classroom/oauth";
import { connectionError, GOOGLE_STATE_COOKIE, googleResponseHeaders } from "@/server/integrations/google-classroom/http";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  let response: NextResponse;
  try {
    const student = await authenticatedStudent();
    if (!student) {
      response = apiError("UNAUTHENTICATED", "Sign in to Kyu and restart the Google connection.", 401);
    } else {
      const code = validateCallback(request.nextUrl.searchParams, request.cookies.get(GOOGLE_STATE_COOKIE)?.value);
      const connection = googleConnection();
      if (request.nextUrl.origin !== connection.config.origin) throw new GoogleConnectionError("INVALID_INPUT");
      const state = request.nextUrl.searchParams.get("state");
      if (!state) throw new GoogleConnectionError("INVALID_INPUT");
      const result = await connection.callback(student.id, state, code);
      response = NextResponse.json({ ok: true, data: result }, { headers: googleResponseHeaders });
    }
  } catch (error) {
    response = connectionError(error);
  }
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.set(GOOGLE_STATE_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/api/connections/google", maxAge: 0 });
  return response;
}
