import { NextResponse } from "next/server";
import { academicRequest } from "@/server/integrations/google-classroom/request";
import { simulatedLmsConnection } from "@/server/integrations/simulated-lms/connection";
import { logConnectEvent, SIMULATED_RETURN_COOKIE, SIMULATED_STATE_COOKIE } from "@/server/integrations/simulated-lms/config";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let state: string | null = null;
  let secure = false;
  const params = new URL(request.url).searchParams;
  const screen = params.get("screen") === "create_account" ? "create_account" : "sign_in";
  const rawReturn = params.get("return");
  const returnTo = rawReturn === "connect" || rawReturn === "courses" ? rawReturn : "settings";
  const response = await academicRequest(request, true, async (ownerId) => {
    const connection = simulatedLmsConnection();
    const flow = await connection.begin(ownerId, screen);
    state = flow.state;
    secure = connection.config.origin.startsWith("https:");
    return { authorizationUrl: flow.url };
  });
  logConnectEvent("start", { screen, returnTo, started: !!state });
  if (state && response instanceof NextResponse) {
    const cookie = { httpOnly: true, secure, sameSite: "lax" as const, path: "/api/connections/simulated-lms", maxAge: 600 };
    response.cookies.set(SIMULATED_STATE_COOKIE, state, cookie);
    response.cookies.set(SIMULATED_RETURN_COOKIE, returnTo, cookie);
  }
  return response;
}
