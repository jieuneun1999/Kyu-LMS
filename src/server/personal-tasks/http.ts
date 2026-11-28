import "server-only";
import { NextResponse } from "next/server";
import { authenticatedStudent } from "@/server/auth/identity";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/auth/site-url";
import { requireSameOrigin, GoogleConnectionError } from "@/server/integrations/google-classroom/oauth";
import { taskOwnerMatches } from "@/features/personal-tasks/contract";

export class TaskError extends Error {
  constructor(public code: "INVALID_INPUT" | "NOT_FOUND" | "CONFLICT" | "UNAVAILABLE", message: string, public status: 400 | 404 | 409 | 413 | 503) { super(message); }
}
export async function readTaskBody(body: ReadableStream<Uint8Array>, limit: number, overflow: TaskError) {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    length += part.value.byteLength;
    if (length > limit) { void reader.cancel().catch(() => {}); throw overflow; }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}
export async function readTaskJson(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json") || !request.body) throw new TaskError("INVALID_INPUT", "Send a JSON task request.", 400);
  const bytes = await readTaskBody(request.body, 65_536, new TaskError("INVALID_INPUT", "This task request is too large.", 400));
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new TaskError("INVALID_INPUT", "This task request could not be read.", 400); }
}
export async function taskRequest<T>(request: Request, mutation: boolean, action: (client: Awaited<ReturnType<typeof createClient>>, ownerId: string) => Promise<T>) {
  try {
    const student = await authenticatedStudent();
    if (!student) return NextResponse.json({ok:false,error:{code:"UNAUTHENTICATED",message:"Sign in to manage your personal tasks."}},{status:401,headers:{"Cache-Control":"private, no-store"}});
    if (!taskOwnerMatches(request.headers.get("x-kyu-student"),student.id)) return NextResponse.json({ok:false,error:{code:"SESSION_CHANGED",message:"Your account changed. Reopen the workspace before saving tasks."}},{status:401,headers:{"Cache-Control":"private, no-store"}});
    if (mutation) requireSameOrigin(request, new URL(siteUrl()).origin);
    return NextResponse.json({ok:true,ownerId:student.id,data:await action(await createClient(),student.id)},{headers:{"Cache-Control":"private, no-store"}});
  } catch (error) {
    const safe = error instanceof TaskError ? error : error instanceof GoogleConnectionError
      ? new TaskError("INVALID_INPUT", "Use this Kyu workspace to save your changes.", 400)
      : new TaskError("UNAVAILABLE", "Personal tasks are unavailable. Try again shortly.", 503);
    return NextResponse.json({ok:false,error:{code:safe.code,message:safe.message}},{status:safe.status,headers:{"Cache-Control":"private, no-store"}});
  }
}
