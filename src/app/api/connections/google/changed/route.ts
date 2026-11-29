import { classroomPushConfig, googleSigningKey, pushedCourseId, verifyPushToken } from "@/server/integrations/google-classroom/push";
import { markClassroomCourseDue } from "@/server/sync/service";

export const runtime = "nodejs";

/** Pub/Sub push from Google Classroom: a course's work changed, so every Kyu account in that course syncs now. */
export async function POST(request: Request) {
  const config = classroomPushConfig();
  if (!config) return new Response(null, { status: 404 });
  if (!await verifyPushToken(request.headers.get("authorization"), config, googleSigningKey)) return new Response(null, { status: 401 });
  const text = await request.text();
  if (text.length > 16_384) return new Response(null, { status: 204 });
  let body: unknown = null;
  try { body = JSON.parse(text); } catch {}
  const courseId = pushedCourseId(body);
  if (courseId) await markClassroomCourseDue(courseId);
  // Always acknowledge a verified push so Pub/Sub does not redeliver it.
  return new Response(null, { status: 204 });
}
