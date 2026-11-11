import { NextResponse } from "next/server";
import { authenticatedStudent } from "@/server/auth/identity";
import { apiError } from "@/server/http";
import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { requireSameOrigin } from "@/server/integrations/google-classroom/oauth";
import { connectionError, GOOGLE_STATE_COOKIE, googleResponseHeaders } from "@/server/integrations/google-classroom/http";
import { taskOwnerMatches } from "@/features/personal-tasks/contract";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const student = await authenticatedStudent();
    if (!student) return apiError("UNAUTHENTICATED", "Sign in to Kyu before connecting Google Classroom.", 401);
    if (!taskOwnerMatches(request.headers.get("x-kyu-student"), student.id)) return NextResponse.json({ok:false,error:{code:"SESSION_CHANGED",message:"Your account changed. Reopen the workspace."}},{status:401,headers:googleResponseHeaders});
    const connection = googleConnection();
    requireSameOrigin(request, connection.config.origin);
    const purpose = new URL(request.url).searchParams.get("purpose") === "submission" ? "submission" : "read";
    const authorization = await connection.begin(student.id, purpose);
    const response = NextResponse.json({ ok: true, ownerId: student.id, data: { authorizationUrl: authorization.url } }, { headers: googleResponseHeaders });
    response.cookies.set(GOOGLE_STATE_COOKIE, authorization.state, {
      httpOnly: true, secure: connection.config.origin.startsWith("https:"), sameSite: "lax",
      path: "/api/connections/google", maxAge: 600,
    });
    return response;
  } catch (error) {
    return connectionError(error);
  }
}
