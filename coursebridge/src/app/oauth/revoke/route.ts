import { NextResponse } from "next/server";
import { revoke } from "@/server/oauth.ts";

export async function POST(req: Request) {
  await revoke(new URLSearchParams(await req.text().catch(() => "")));
  return NextResponse.json({ revoked: true }, { headers: { "Cache-Control": "no-store" } });
}
