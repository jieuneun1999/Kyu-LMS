import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { joinGoogleClass } from "@/server/integrations/google-classroom/enrollment";
import { classroomJoinCode } from "@/server/integrations/google-classroom/enrollment-provider";
import { GOOGLE_RETURN_COOKIE, GOOGLE_STATE_COOKIE } from "@/server/integrations/google-classroom/http";
import { isObject } from "@/features/personal-tasks/contract";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let consent: { state: string; secure: boolean; returnTo: "connect" | "settings" | "courses" } | undefined;
  const response = await academicRequest(request, true, async (ownerId, client) => {
    const input: unknown = await request.json().catch(() => null);
    const joinCode = isObject(input) ? classroomJoinCode(input.joinCode) : null;
    if (!isObject(input) || !joinCode) {
      throw new AcademicError("INVALID_CLASS_CODE", "Enter the Google Classroom code from your instructor.", 400);
    }
    const returnTo = input.returnTo === "connect" || input.returnTo === "courses" ? input.returnTo : "settings";
    const result = await joinGoogleClass(ownerId, client, { joinCode, returnTo });
    if (result.status !== "consent") return result;
    consent = { state: result.authorization.state, secure: result.secure, returnTo };
    return { status: result.status, authorizationUrl: result.authorization.url };
  });
  if (consent) {
    const cookie = { httpOnly: true, secure: consent.secure, sameSite: "lax" as const, path: "/api/connections/google", maxAge: 600 };
    response.cookies.set(GOOGLE_STATE_COOKIE, consent.state, cookie);
    response.cookies.set(GOOGLE_RETURN_COOKIE, consent.returnTo, cookie);
  }
  return response;
}
