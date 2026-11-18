import { NextResponse } from "next/server";
import { authenticatedStudent } from "@/server/auth/identity";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/features/personal-tasks/contract";
import { apiError } from "@/server/http";
import { simulatedLmsConfig } from "@/server/integrations/simulated-lms/config";
import { isHiddenCourse } from "@/server/workspace-catalogue";

export async function GET(_request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const student = await authenticatedStudent();
  if (!student) return apiError("UNAUTHENTICATED", "Sign in to open your course.", 401);
  const { courseId } = await params;
  if (!isUuid(courseId) || isHiddenCourse(student.id, courseId)) return apiError("NOT_FOUND", "Course unavailable.", 404);
  const client = await createClient();
  const { data: course, error } = await client.from("courses").select("external_course_id")
    .eq("id", courseId).eq("user_id", student.id).eq("provider", "simulated_lms").maybeSingle();
  if (error) return apiError("UNAVAILABLE", "The course could not be opened.", 503);
  if (!course || !isUuid(course.external_course_id)) return apiError("NOT_FOUND", "Course unavailable.", 404);
  try {
    const destination = new URL(`/student/classes/${course.external_course_id}`, simulatedLmsConfig().baseUrl);
    return NextResponse.redirect(destination, { status: 303, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  } catch {
    return apiError("UNAVAILABLE", "The simulated LMS is unavailable.", 503);
  }
}
