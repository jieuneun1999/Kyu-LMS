import "server-only";
import { isObject, isUuid } from "@/features/personal-tasks/contract";

function hiddenIds(ownerId: string, setting: "KYU_HIDDEN_COURSES" | "KYU_HIDDEN_PROVIDER_ITEMS"): ReadonlySet<string> {
  const raw = process.env[setting];
  if (!raw) return new Set();
  const config: unknown = JSON.parse(raw);
  if (!isObject(config)) throw new Error(`Invalid ${setting} configuration.`);
  const ids = config[ownerId];
  if (ids === undefined) return new Set();
  if (!Array.isArray(ids) || !ids.every(isUuid)) throw new Error(`Invalid ${setting} configuration.`);
  return new Set(ids.map(id => id.toLowerCase()));
}

export function isHiddenCourse(ownerId: string, courseId: string): boolean {
  return hiddenIds(ownerId, "KYU_HIDDEN_COURSES").has(courseId.toLowerCase());
}

export function isHiddenProviderItem(ownerId: string, itemId: string): boolean {
  return hiddenIds(ownerId, "KYU_HIDDEN_PROVIDER_ITEMS").has(itemId.toLowerCase());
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
  const hidden = new Set(hiddenIds(ownerId, "KYU_HIDDEN_COURSES"));
  const hiddenItems = hiddenIds(ownerId, "KYU_HIDDEN_PROVIDER_ITEMS");
  const links = Object.entries(classroomStudySources(ownerId));
  if (links.length) {
    const active = new Map(snapshot.courses.flatMap(course => isObject(course) && isUuid(course.id) && course.stale === false
      ? [[course.id.toLowerCase(), course.provider]] : []));
    for (const [classroom, source] of links) {
      if (!hidden.has(classroom) && active.get(classroom) === "google_classroom" && active.get(source) === "simulated_lms") hidden.add(source);
    }
  }
  // Switching Simulated Microsoft Teams students keeps each old connection's copy of a class. Show one copy per class:
  // the live one, otherwise the most recently synced.
  const keep = new Map<string, { id: string; rank: string }>();
  const duplicates: string[] = [];
  for (const course of snapshot.courses) {
    if (!isObject(course) || course.provider !== "simulated_lms" || !isUuid(course.id) || !isObject(course.provider_metadata) ||
      typeof course.provider_metadata.webUrl !== "string") continue;
    const rank = `${course.stale === false ? 1 : 0}|${typeof course.synced_at === "string" ? course.synced_at : ""}`;
    const current = keep.get(course.provider_metadata.webUrl);
    if (!current) { keep.set(course.provider_metadata.webUrl, { id: course.id, rank }); continue; }
    if (rank > current.rank) { duplicates.push(current.id); keep.set(course.provider_metadata.webUrl, { id: course.id, rank }); }
    else duplicates.push(course.id);
  }
  for (const id of duplicates) hidden.add(id.toLowerCase());
  if (!hidden.size && !hiddenItems.size) return snapshot;
  return {
    ...snapshot,
    courses: snapshot.courses.filter(course => !isObject(course) || !isUuid(course.id) || !hidden.has(course.id.toLowerCase())),
    providerItems: snapshot.providerItems.filter(item => {
      if (!isObject(item)) return true;
      if (isUuid(item.course_id) && hidden.has(item.course_id.toLowerCase())) return false;
      return !isUuid(item.id) || !hiddenItems.has(item.id.toLowerCase());
    }),
  };
}
