import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireStudent } from "@/server/auth/identity";
import { isHiddenCourse } from "@/server/workspace-catalogue";

export interface TeacherWorkspaceAccess {
  canTeach: boolean;
  hasStudentCourses: boolean;
}

/**
 * Authorizes Teacher Workspace access strictly from server-readable course and lecture memberships.
 * A user qualifies when they hold an active instructor grant or teach a non-stale classroom course.
 */
export const teacherWorkspaceAccess = cache(async (ownerId: string): Promise<TeacherWorkspaceAccess> => {
  const client = await createClient();
  const [membershipsResult, coursesResult] = await Promise.all([
    client
      .from("lecture_memberships")
      .select("course_id")
      .eq("user_id", ownerId)
      .eq("role", "instructor")
      .is("revoked_at", null),
    client
      .from("courses")
      .select("id, classroom_role, stale")
      .eq("user_id", ownerId),
  ]);

  const instructorIds = new Set(
    (membershipsResult.error ? [] : membershipsResult.data ?? [])
      .map((row) => row.course_id)
      .filter((id) => !isHiddenCourse(ownerId, id))
  );

  const visibleCourses = (coursesResult.error ? [] : coursesResult.data ?? []).filter(
    (course) => !isHiddenCourse(ownerId, course.id)
  );

  let hasTeacherCourse = instructorIds.size > 0;
  let hasStudentCourses = false;

  for (const course of visibleCourses) {
    const isTeacherCourse =
      instructorIds.has(course.id) || (course.classroom_role === "teacher" && !course.stale);
    if (isTeacherCourse) {
      hasTeacherCourse = true;
    } else if (!course.stale) {
      hasStudentCourses = true;
    }
  }

  return {
    canTeach: hasTeacherCourse,
    hasStudentCourses,
  };
});

/** Server guard for all Kyu Teacher Workspace pages. Returns 404 for non-teachers. */
export async function requireTeacher() {
  const student = await requireStudent();
  const access = await teacherWorkspaceAccess(student.id);
  if (!access.canTeach) {
    notFound();
  }
  return { student, access };
}
