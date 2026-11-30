import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { authenticatedStudent } from "@/server/auth/identity";
import { siteUrl } from "@/lib/auth/site-url";
import { logConnectEvent, SIMULATED_RETURN_COOKIE, SIMULATED_STATE_COOKIE, SimulatedLmsError } from "@/server/integrations/simulated-lms/config";
import { simulatedLmsConnection } from "@/server/integrations/simulated-lms/connection";
import { markAccountDue, syncConnectedAccount } from "@/server/sync/service";

export const runtime = "nodejs";

function sameState(a: string | null, b: string | undefined) {
  return !!a && !!b && /^[A-Za-z0-9_-]{43}$/.test(a) && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** Browser lands here from Simulated Microsoft Teams consent; always redirects back to Settings with an outcome code, never tokens. */
export async function GET(request: NextRequest) {
  let outcome = "connected";
  try {
    const student = await authenticatedStudent();
    const params = request.nextUrl.searchParams;
    const state = params.get("state");
    if (!student) outcome = "sign_in_required";
    else if (!request.cookies.get(SIMULATED_STATE_COOKIE)?.value) outcome = params.has("error") ? "denied" : "authorization_expired";
    else if (!sameState(state, request.cookies.get(SIMULATED_STATE_COOKIE)?.value) || params.getAll("state").length !== 1) outcome = "invalid_input";
    else if (params.has("error")) outcome = params.get("error") === "access_denied" ? "denied" : "reconnect_required";
    else {
      const code = params.get("code");
      if (!code || params.getAll("code").length !== 1) throw new SimulatedLmsError("INVALID_INPUT");
      const { accountId } = await simulatedLmsConnection().callback(student.id, state!, code);
      try {
        await syncConnectedAccount({
          userId: student.id,
          provider: "simulated_lms",
          trigger: "oauth_callback",
          signal: AbortSignal.timeout(20_000),
        });
      } catch {
        // The connection is saved; the scheduler finishes the first sync.
        outcome = "connected_sync_pending";
        await markAccountDue(accountId);
      }
    }
  } catch (error) {
    outcome = error instanceof SimulatedLmsError ? error.code.toLowerCase() : "unavailable";
  }
  const rawReturn = request.cookies.get(SIMULATED_RETURN_COOKIE)?.value;
  const returnTo = rawReturn === "connect" ? "connect" : rawReturn === "courses" ? "courses" : "settings";
  logConnectEvent("callback", { outcome, returnTo });
  const destination = new URL(returnTo === "connect" ? "/connect" : returnTo === "courses" ? "/courses" : "/settings", siteUrl());
  destination.search = new URLSearchParams(returnTo === "settings" ? { tab: "account-connections", simulated: outcome } : { simulated: outcome }).toString();
  const response = NextResponse.redirect(destination, { status: 303, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  response.cookies.set(SIMULATED_STATE_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/api/connections/simulated-lms", maxAge: 0 });
  response.cookies.set(SIMULATED_RETURN_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/api/connections/simulated-lms", maxAge: 0 });
  return response;
}
