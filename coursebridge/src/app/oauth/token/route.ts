import { NextResponse } from "next/server";
import { exchangeToken } from "@/server/oauth.ts";

export async function POST(req: Request) {
  const form = new URLSearchParams(await req.text().catch(() => ""));
  const result = await exchangeToken(form);
  const status = "error" in result ? (result.error === "invalid_client" ? 401 : 400) : 200;
  return NextResponse.json(result, { status, headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
}
