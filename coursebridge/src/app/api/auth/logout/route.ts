import { NextResponse } from "next/server";
import { endSession } from "@/server/auth.ts";

export async function POST() {
  await endSession();
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
