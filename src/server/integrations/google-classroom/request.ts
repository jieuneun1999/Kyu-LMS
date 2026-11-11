import "server-only";
import { NextResponse } from "next/server";
import { authenticatedStudent } from "@/server/auth/identity";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/auth/site-url";
import { taskOwnerMatches } from "@/features/personal-tasks/contract";
import { GoogleConnectionError, requireSameOrigin } from "./oauth";
import { GoogleReadError } from "./read";

export class AcademicError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, message: string, status = 503) { super(message); this.code = code; this.status = status; }
}

export async function academicRequest<T>(request: Request, mutation: boolean, action: (ownerId: string, client: Awaited<ReturnType<typeof createClient>>) => Promise<T>) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  try {
    const student = await authenticatedStudent();
    if (!student) throw new AcademicError("UNAUTHENTICATED", "Sign in to Kyu to access your workspace.", 401);
    if (!taskOwnerMatches(request.headers.get("x-kyu-student"), student.id)) throw new AcademicError("SESSION_CHANGED", "Your account changed. Reopen the workspace.", 401);
    if (mutation) requireSameOrigin(request, new URL(siteUrl()).origin);
    return NextResponse.json({ ok: true, ownerId: student.id, data: await action(student.id, await createClient()) }, { headers });
  } catch (error) {
    const safe = error instanceof AcademicError ? error
      : error instanceof GoogleConnectionError ? new AcademicError(error.code, error.message, error.code === "INVALID_INPUT" ? 400 : 503)
      : error instanceof GoogleReadError ? new AcademicError(error.code, error.code === "RECONNECT_REQUIRED" ? "Google authorization expired. Reconnect Google Classroom." : error.message, error.code === "FORBIDDEN" ? 403 : 503)
      : new AcademicError("UNAVAILABLE", "Your academic data could not be loaded. Saved records have been retained.");
    return NextResponse.json({ ok: false, error: { code: safe.code, message: safe.message } }, { status: safe.status, headers });
  }
}
