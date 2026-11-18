import "server-only";
import { isObject, isUuid } from "@/features/personal-tasks/contract";

function hiddenCourses(ownerId: string): ReadonlySet<string> {
  const raw = process.env.KYU_HIDDEN_COURSES;
  if (!raw) return new Set();
  const config: unknown = JSON.parse(raw);
  if (!isObject(config)) throw new Error("Invalid hidden course configuration.");
  const courses = config[ownerId];
  if (courses === undefined) return new Set();
  if (!Array.isArray(courses) || !courses.every(isUuid)) throw new Error("Invalid hidden course configuration.");
  return new Set(courses.map(id => id.toLowerCase()));
}

export function isHiddenCourse(ownerId: string, courseId: string): boolean {
  return hiddenCourses(ownerId).has(courseId.toLowerCase());
}

export function visibleCatalogue(snapshot: unknown, ownerId: string): unknown {
  const hidden = hiddenCourses(ownerId);
  if (!hidden.size || !isObject(snapshot) || !Array.isArray(snapshot.courses) || !Array.isArray(snapshot.providerItems)) return snapshot;
  return {
    ...snapshot,
    courses: snapshot.courses.filter(course => !isObject(course) || !isUuid(course.id) || !hidden.has(course.id.toLowerCase())),
    providerItems: snapshot.providerItems.filter(item => !isObject(item) || !isUuid(item.course_id) || !hidden.has(item.course_id.toLowerCase())),
  };
}
