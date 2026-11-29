import { NextResponse } from "next/server";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { markCourseBridgeChangeDue } from "@/server/sync/service";
import { verifyCourseBridgeChange } from "@/server/integrations/simulated-lms/change-signal";

export const runtime = "nodejs";

/** Simulated Microsoft Teams calls this after a class or student changes, so the affected Kyu accounts sync within seconds. */
export async function POST(request: Request) {
  const body = await request.text();
  if (body.length > 1_000 || !verifyCourseBridgeChange(process.env.KYU_SYNC_WEBHOOK_SECRET,
    request.headers.get("x-coursebridge-timestamp"), request.headers.get("x-coursebridge-signature"), body)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  let change: unknown;
  try { change = JSON.parse(body); } catch { change = null; }
  const classId = isObject(change) && isUuid(change.classId) ? change.classId : null;
  const studentId = isObject(change) && isUuid(change.studentId) ? change.studentId : null;
  if (!classId && !studentId) return NextResponse.json({ ok: false }, { status: 400, headers: { "Cache-Control": "no-store" } });
  const accounts = await markCourseBridgeChangeDue(classId ? { classId } : { studentId: studentId! });
  return NextResponse.json({ ok: true, accounts }, { headers: { "Cache-Control": "no-store" } });
}
