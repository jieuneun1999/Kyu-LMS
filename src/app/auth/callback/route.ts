import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveRedirectOrigin, safeNextPath } from "@/lib/auth/site-url";

const AUTH_REDIRECT_HEADERS = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
} as const;

export async function GET(request: NextRequest) {
  const origin = resolveRedirectOrigin(request);
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const destination = safeNextPath(request.nextUrl.searchParams.get("next"), "/home");
      return NextResponse.redirect(new URL(destination, origin), { headers: AUTH_REDIRECT_HEADERS });
    }
  }
  return NextResponse.redirect(new URL("/sign-in?auth_error=1", origin), { headers: AUTH_REDIRECT_HEADERS });
}
