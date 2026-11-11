import "server-only";
import { NextResponse } from "next/server";

export function apiSuccess<T>(data: T) {
  return NextResponse.json({ ok: true, data }, { headers: { "Cache-Control": "private, no-store" } });
}

export function apiError(code: "UNAUTHENTICATED" | "NOT_FOUND" | "INVALID_INPUT" | "UNAVAILABLE", message: string, status: 400 | 401 | 404 | 503) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status, headers: { "Cache-Control": "private, no-store" } });
}
