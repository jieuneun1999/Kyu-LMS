import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/auth/redirect";
import { siteUrl } from "@/lib/auth/site-url";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const next = request.nextUrl.searchParams.get("next");
      const destination = next === "/update-password" ? next : safeReturnPath(next);
      return NextResponse.redirect(new URL(destination, siteUrl()), { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
    }
  }
  return NextResponse.redirect(new URL("/sign-in?auth_error=1", siteUrl()), { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
