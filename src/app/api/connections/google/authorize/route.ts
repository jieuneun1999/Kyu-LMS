import { NextResponse } from "next/server";
import { authenticatedStudent } from "@/server/auth/identity";
import { apiError } from "@/server/http";
import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { GoogleConnectionError, requireSameOrigin } from "@/server/integrations/google-classroom/oauth";
import { GOOGLE_AUTH_MODES, type GoogleAuthMode } from "@/server/integrations/google-classroom/scopes";
import { activityReturnValue } from "@/server/integrations/google-classroom/activity-return";
import { connectionError, GOOGLE_RETURN_COOKIE, GOOGLE_STATE_COOKIE, googleResponseHeaders } from "@/server/integrations/google-classroom/http";
import { taskOwnerMatches } from "@/features/personal-tasks/contract";

export const runtime = "nodejs";

function parseAuthMode(searchParams: URLSearchParams): GoogleAuthMode {
  const modeParam = searchParams.get("mode");
  if (modeParam !== null) {
    if (modeParam !== "enroll" && modeParam !== "meet" && (GOOGLE_AUTH_MODES as readonly string[]).includes(modeParam)) {
      return modeParam as GoogleAuthMode;
    }
    throw new GoogleConnectionError("INVALID_INPUT");
  }
  const purposeParam = searchParams.get("purpose");
  if (purposeParam === null || purposeParam === "read") return "read";
  if (purposeParam === "submission") return "submission";
  throw new GoogleConnectionError("INVALID_INPUT");
}

export async function POST(request: Request) {
  try {
    const student = await authenticatedStudent();
    if (!student) return apiError("UNAUTHENTICATED", "Sign in to Kyu before connecting Google Classroom.", 401);
    if (!taskOwnerMatches(request.headers.get("x-kyu-student"), student.id)) return NextResponse.json({ok:false,error:{code:"SESSION_CHANGED",message:"Your account changed. Reopen the workspace."}},{status:401,headers:googleResponseHeaders});
    const connection = googleConnection();
    requireSameOrigin(request, connection.config.origin);
    const mode = parseAuthMode(new URL(request.url).searchParams);
    const authorization = await connection.begin(student.id, mode);
    const response = NextResponse.json({ ok: true, ownerId: student.id, data: { authorizationUrl: authorization.url } }, { headers: googleResponseHeaders });
    const cookie = { httpOnly: true, secure: connection.config.origin.startsWith("https:"), sameSite: "lax" as const, path: "/api/connections/google", maxAge: 600 };
    response.cookies.set(GOOGLE_STATE_COOKIE, authorization.state, cookie);
    const { searchParams } = new URL(request.url);
    const activity = activityReturnValue(searchParams.get("courseId"), searchParams.get("itemId"));
    const rawReturn = searchParams.get("return");
    const returnTo = rawReturn === "connect" || rawReturn === "courses" ? rawReturn : "settings";
    response.cookies.set(GOOGLE_RETURN_COOKIE, activity ?? returnTo, cookie);
    return response;
  } catch (error) {
    return connectionError(error);
  }
}
