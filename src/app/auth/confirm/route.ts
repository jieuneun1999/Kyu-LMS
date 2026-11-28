import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/auth/redirect";
import { resolveRedirectOrigin } from "@/lib/auth/site-url";

const AUTH_REDIRECT_HEADERS = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
} as const;

export async function GET(request: NextRequest) {
  const origin = resolveRedirectOrigin(request);
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  if (tokenHash && (type === "email" || type === "recovery" || type === "signup")) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      const next = request.nextUrl.searchParams.get("next");
      const destination = type === "recovery"
        ? "/update-password"
        : safeReturnPath(next, "/connect");
      return NextResponse.redirect(new URL(destination, origin), { headers: AUTH_REDIRECT_HEADERS });
    }
  }
  return NextResponse.redirect(new URL("/sign-in?auth_error=1", origin), { headers: AUTH_REDIRECT_HEADERS });
}
