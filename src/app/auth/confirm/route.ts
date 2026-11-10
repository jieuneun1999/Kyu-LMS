import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/auth/site-url";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  if (tokenHash && (type === "email" || type === "recovery" || type === "signup")) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL(type === "recovery" ? "/update-password" : "/connect", siteUrl()), { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  }
  return NextResponse.redirect(new URL("/sign-in?auth_error=1", siteUrl()), { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
