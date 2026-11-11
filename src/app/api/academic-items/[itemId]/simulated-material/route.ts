import { NextResponse } from "next/server";
import { authenticatedStudent } from "@/server/auth/identity";
import { createClient } from "@/lib/supabase/server";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { taskOwnerMatches } from "@/features/personal-tasks/contract";
import { simulatedMaterial } from "@/server/integrations/simulated-lms/material";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  try {
    const student = await authenticatedStudent();
    if (!student) throw new AcademicError("UNAUTHENTICATED", "Sign in to Kyu to open materials.", 401);
    if (!taskOwnerMatches(request.headers.get("x-kyu-student"), student.id)) throw new AcademicError("SESSION_CHANGED", "Your account changed. Reopen the workspace.", 401);
    const result = await simulatedMaterial(student.id, await createClient(), (await params).itemId);
    if (result.kind === "link") return NextResponse.json({ ok: true, ownerId: student.id, data: { url: result.url } }, { headers });
    return new Response(result.body, { headers: { ...headers, "Content-Type": result.type, "Content-Disposition": result.disposition } });
  } catch (error) {
    const safe = error instanceof AcademicError ? error : new AcademicError("UNAVAILABLE", "The material could not be opened.");
    return NextResponse.json({ ok: false, error: { code: safe.code, message: safe.message } }, { status: safe.status, headers });
  }
}
