import { NextResponse } from "next/server";
import { academicRequest } from "@/server/integrations/google-classroom/request";
import { simulatedLmsConnection } from "@/server/integrations/simulated-lms/connection";
import { SIMULATED_STATE_COOKIE } from "@/server/integrations/simulated-lms/config";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let state: string | null = null;
  let secure = false;
  const response = await academicRequest(request, true, async (ownerId) => {
    const connection = simulatedLmsConnection();
    const screen = new URL(request.url).searchParams.get("screen") === "create_account" ? "create_account" : "sign_in";
    const flow = await connection.begin(ownerId, screen);
    state = flow.state;
    secure = connection.config.origin.startsWith("https:");
    return { authorizationUrl: flow.url };
  });
  if (state && response instanceof NextResponse) {
    response.cookies.set(SIMULATED_STATE_COOKIE, state, { httpOnly: true, secure, sameSite: "lax", path: "/api/connections/simulated-lms", maxAge: 600 });
  }
  return response;
}
