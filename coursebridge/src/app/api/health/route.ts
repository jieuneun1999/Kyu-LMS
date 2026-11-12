import { NextResponse } from "next/server";
import { PROVIDER } from "@/server/config.ts";
import { asService } from "@/server/db.ts";

export async function GET() {
  await asService((tx) => tx.query("select 1"));
  return NextResponse.json({ ok: true, provider: PROVIDER }, { headers: { "Cache-Control": "no-store" } });
}
