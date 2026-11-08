import "server-only";
import { NextResponse } from "next/server";
import { GoogleConnectionError } from "./oauth";

export const GOOGLE_STATE_COOKIE = "kyu_google_state";
export const googleResponseHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export function connectionError(error: unknown) {
  const safe = error instanceof GoogleConnectionError ? error : new GoogleConnectionError("UNAVAILABLE");
  const status = safe.code === "UNAVAILABLE" ? 503 : 400;
  return NextResponse.json({ ok: false, error: { code: safe.code, message: safe.message } }, { status, headers: googleResponseHeaders });
}
