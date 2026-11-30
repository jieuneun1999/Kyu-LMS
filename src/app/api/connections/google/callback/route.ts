import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { joinGoogleClass } from "@/server/integrations/google-classroom/enrollment";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { authenticatedStudent } from "@/server/auth/identity";
import { apiError } from "@/server/http";
import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { GoogleConnectionError, requireRequestOrigin, validateCallback } from "@/server/integrations/google-classroom/oauth";
import { activityReturnPath } from "@/server/integrations/google-classroom/activity-return";
import { connectionError, GOOGLE_RETURN_COOKIE, GOOGLE_STATE_COOKIE, googleResponseHeaders } from "@/server/integrations/google-classroom/http";
import { siteUrl } from "@/lib/auth/site-url";
import { classifySyncFailure, syncConnectedAccount } from "@/server/sync/service";
import { publishWithMeet } from "@/server/lectures/meet";
import { isUuid } from "@/features/personal-tasks/contract";

/** Add lecture starts Meet consent with "lecture:<course id>", so cancellations also return to that class. */
function lectureReturn(value: string | undefined) {
  const courseId = value?.startsWith("lecture:") ? value.slice(8) : "";
  return isUuid(courseId) ? courseId : null;
}

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  let response: NextResponse;
  let outcome = "connected";
  let enrollmentReturn: "connect" | "settings" | "courses" | undefined;
  let joinedCourseId: string | null = null;
  let lectureCourseId = lectureReturn(request.cookies.get(GOOGLE_RETURN_COOKIE)?.value);
  try {
    const student = await authenticatedStudent();
    if (!student) {
      outcome = "sign_in_required";
      response = apiError("UNAUTHENTICATED", "Sign in to Kyu and restart the Google connection.", 401);
    } else {
      const code = validateCallback(request.nextUrl.searchParams, request.cookies.get(GOOGLE_STATE_COOKIE)?.value);
      const connection = googleConnection();
      requireRequestOrigin(request, connection.config.origin);
      const state = request.nextUrl.searchParams.get("state");
      if (!state) throw new GoogleConnectionError("INVALID_INPUT");
      const { enrollment, meet, ...result } = await connection.callback(student.id, state, code);
      enrollmentReturn = enrollment?.returnTo;
      let initialSync: { status: string } | undefined;
      if (meet) {
        lectureCourseId = meet.courseId;
        try {
          await publishWithMeet(student.id, meet.courseId, meet.requestId, meet.draft, { allowConsent: false });
          outcome = "meet_published";
        } catch (error) {
          outcome = error instanceof AcademicError && error.code === "MEET_UNCERTAIN" ? "meet_uncertain" : "meet_failed";
        }
      } else if (enrollment) {
        try {
          const joined = await joinGoogleClass(student.id, await createClient(), { ...enrollment, accountId: result.accountId });
          if (joined.status !== "enrolled") throw new GoogleConnectionError("INVALID_INPUT");
          joinedCourseId = joined.course.id;
          outcome = joined.synced ? "class_joined" : "class_joined_syncing";
          initialSync = { status: joined.synced ? "succeeded" : "pending" };
        } catch (error) {
          outcome = error instanceof AcademicError && error.code === "CLASSROOM_JOIN_UNCONFIRMED"
            ? "class_join_unconfirmed" : "class_join_fallback";
        }
      } else if (result.mode === "roster") {
        outcome = "names_shared";
      } else if (result.purpose === "submission") {
        outcome = "submission_connected";
      } else {
        try {
          const synced = await syncConnectedAccount({
            userId: student.id,
            provider: "google_classroom",
            trigger: "oauth_callback",
            signal: AbortSignal.timeout(20_000),
          });
          initialSync = { status: typeof synced.status === "string" ? synced.status : "succeeded" };
        } catch (syncError) {
          const classified = classifySyncFailure(syncError);
          if (classified.kind === "RECONNECT_REQUIRED") {
            outcome = "reconnect_required";
            initialSync = { status: "reconnect_required" };
          } else {
            initialSync = { status: classified.code === "SYNC_TIMEOUT" ? "pending" : "failed" };
          }
        }
      }
      response = NextResponse.json(
        { ok: true, data: { ...result, ...(initialSync ? { initialSync } : {}), ...(enrollment ? { enrollmentOutcome: outcome } : {}) } },
        { headers: googleResponseHeaders },
      );
    }
  } catch (error) {
    outcome = error instanceof GoogleConnectionError ? error.code.toLowerCase() : "unavailable";
    response = connectionError(error);
  }
  if (request.headers.get("accept")?.includes("text/html")) {
    const rawReturn = enrollmentReturn ?? request.cookies.get(GOOGLE_RETURN_COOKIE)?.value;
    const activityPath = activityReturnPath(rawReturn);
    const returnTarget = rawReturn === "connect" ? "connect" : rawReturn === "courses" ? "courses" : "settings";
    const destination = new URL(
      activityPath ? activityPath
      : lectureCourseId ? `/teacher/classes/${lectureCourseId}`
      : joinedCourseId ? `/courses/${joinedCourseId}`
      : returnTarget === "connect" ? "/connect"
      : returnTarget === "courses" ? "/courses"
      : "/settings",
      siteUrl(),
    );
    if (activityPath) {
      destination.search = new URLSearchParams({ google: outcome }).toString();
    } else if (lectureCourseId) {
      destination.search = new URLSearchParams({ tab: "lectures", meet: outcome.startsWith("meet_") ? outcome.slice(5) : outcome === "wrong_account" ? "wrong_account" : outcome === "reconnect_required" ? "not_granted" : "cancelled" }).toString();
    } else if (!joinedCourseId) {
      destination.search = new URLSearchParams(returnTarget === "settings" ? { tab: "account-connections", google: outcome } : { google: outcome }).toString();
    }
    response = NextResponse.redirect(destination, { status: 303, headers: googleResponseHeaders });
  }
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.set(GOOGLE_STATE_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/api/connections/google", maxAge: 0 });
  response.cookies.set(GOOGLE_RETURN_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/api/connections/google", maxAge: 0 });
  return response;
}
