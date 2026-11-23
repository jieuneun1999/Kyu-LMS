import type { AcademicItem } from "./types";
import type { Course } from "@/features/courses/types";

export function currentWorkItems(items: readonly AcademicItem[], courses: readonly Pick<Course, "id" | "stale">[]) {
  const currentCourses = new Set(courses.filter(course => course.stale === false).map(course => course.id));
  // A stale item in a current course was absent from its latest complete sync.
  return items.filter(item => item.source === "personal" || !item.stale || !currentCourses.has(item.courseId));
}
