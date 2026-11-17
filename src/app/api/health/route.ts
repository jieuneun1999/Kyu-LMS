import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  let ready = false;
  try {
    const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (raw && key) {
      const origin = new URL(raw);
      if (origin.protocol === "https:" && !origin.username && !origin.password && origin.origin === raw) {
        const result = await fetch(new URL("/rest/v1/courses?select=id&limit=0", origin), {
          method: "HEAD", headers: { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) },
          redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5_000),
        });
        ready = result.ok;
      }
    }
  } catch { /* Readiness exposes no dependency credentials or provider response details. */ }
  return NextResponse.json({ ok: ready, service: "kyu", status: ready ? "ready" : "unavailable" }, {
    status: ready ? 200 : 503, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
