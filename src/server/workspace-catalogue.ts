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

function classroomStudySources(ownerId: string): Record<string, string> {
  const config: unknown = JSON.parse(process.env.KYU_CLASSROOM_STUDY_SOURCES || "{}");
  if (!isObject(config)) throw new Error("Invalid Classroom study source configuration.");
  const links = config[ownerId];
  if (links === undefined) return {};
  if (!isObject(links)) throw new Error("Invalid Classroom study source configuration.");
  return Object.fromEntries(Object.entries(links).map(([classroom, source]) => {
    if (!isUuid(classroom) || !isUuid(source) || classroom.toLowerCase() === source.toLowerCase()) {
      throw new Error("Invalid Classroom study source configuration.");
    }
    return [classroom.toLowerCase(), source.toLowerCase()];
  }));
}

export function classroomStudySource(ownerId: string, course: { id: string; provider: string; stale: boolean }): string | null {
  if (course.provider !== "google_classroom" || course.stale) return null;
  return classroomStudySources(ownerId)[course.id.toLowerCase()] ?? null;
}

export function visibleCatalogue(snapshot: unknown, ownerId: string): unknown {
  if (!isObject(snapshot) || !Array.isArray(snapshot.courses) || !Array.isArray(snapshot.providerItems)) return snapshot;
  const hidden = new Set(hiddenCourses(ownerId));
  const links = Object.entries(classroomStudySources(ownerId));
  if (links.length) {
    const active = new Map(snapshot.courses.flatMap(course => isObject(course) && isUuid(course.id) && course.stale === false
      ? [[course.id.toLowerCase(), course.provider]] : []));
    for (const [classroom, source] of links) {
      if (!hidden.has(classroom) && active.get(classroom) === "google_classroom" && active.get(source) === "simulated_lms") hidden.add(source);
    }
  }
  if (!hidden.size) return snapshot;
  return {
    ...snapshot,
    courses: snapshot.courses.filter(course => !isObject(course) || !isUuid(course.id) || !hidden.has(course.id.toLowerCase())),
    providerItems: snapshot.providerItems.filter(item => !isObject(item) || !isUuid(item.course_id) || !hidden.has(item.course_id.toLowerCase())),
  };
}
