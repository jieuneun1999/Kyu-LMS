import { NextResponse } from "next/server";
import { authenticatedStudent } from "@/server/auth/identity";
import { apiError } from "@/server/http";
import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { requireSameOrigin } from "@/server/integrations/google-classroom/oauth";
import { connectionError, GOOGLE_STATE_COOKIE, googleResponseHeaders } from "@/server/integrations/google-classroom/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const student = await authenticatedStudent();
    if (!student) return apiError("UNAUTHENTICATED", "Sign in to Kyu before connecting Google Classroom.", 401);
    const connection = googleConnection();
    requireSameOrigin(request, connection.config.origin);
    const authorization = await connection.begin(student.id);
    const response = NextResponse.redirect(authorization.url, { status: 303, headers: googleResponseHeaders });
    response.cookies.set(GOOGLE_STATE_COOKIE, authorization.state, {
      httpOnly: true, secure: connection.config.origin.startsWith("https:"), sameSite: "lax",
      path: "/api/connections/google", maxAge: 600,
    });
    return response;
  } catch (error) {
    return connectionError(error);
  }
}
