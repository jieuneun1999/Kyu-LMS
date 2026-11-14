import { NextResponse } from "next/server";
import { backend, PROVIDER } from "@/server/config.ts";
import { asService } from "@/server/db.ts";

export async function GET() {
  await asService((tx) => tx.query("select 1"));
  return NextResponse.json({ ok: true, provider: PROVIDER, backend: backend() }, { headers: { "Cache-Control": "no-store" } });
}
