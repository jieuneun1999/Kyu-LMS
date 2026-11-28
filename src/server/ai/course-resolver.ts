export type ResolvableCourse = { id: string; name: string; code: string | null };

const STOP = new Set(["of", "and", "the", "for", "in", "to", "a", "an", "&"]);

/** Names a student might type for a course: its code, full name, and initials of a multi-word name ("OOP", "DM"). */
export function courseAliases(course: ResolvableCourse): string[] {
  const aliases = new Set<string>();
  const add = (value: string | null | undefined) => {
    const clean = value?.trim().toLowerCase().replace(/\s+/g, " ");
    if (clean && clean.length >= 2) aliases.add(clean);
  };
  add(course.code);
  add(course.name);
  const words = course.name.split(/[\s\-–—_/|:,]+/).filter(word => /^[A-Za-z]/.test(word) && !STOP.has(word.toLowerCase()));
  if (words.length >= 2) add(words.map(word => word[0]).join(""));
  return [...aliases];
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The single course the question names, or null when it names none or more than one. */
export function courseNamedIn(question: string, courses: readonly ResolvableCourse[]): string | null {
  const text = ` ${question.toLowerCase().replace(/\s+/g, " ")} `;
  const hits = courses.filter(course => courseAliases(course).some(alias =>
    new RegExp(`(^|[^a-z0-9])${escape(alias)}([^a-z0-9]|$)`).test(text)));
  return hits.length === 1 ? hits[0].id : null;
}

export type CourseChoice =
  | { kind: "course"; courseId: string; reason: "named" | "continued" | "only_indexed" }
  | { kind: "clarify"; courses: ResolvableCourse[] };

/**
 * Picks the course for a Learn or Practice question asked without a course context.
 * Order: a course the question names, the course this conversation is about, the only course with indexed materials.
 * Never guesses between several courses.
 */
export async function chooseStudyCourse(
  question: string,
  courses: readonly ResolvableCourse[],
  lastCourseId: string | null,
  hasMaterials: (courseId: string) => Promise<boolean>,
): Promise<CourseChoice> {
  const named = courseNamedIn(question, courses);
  if (named) return { kind: "course", courseId: named, reason: "named" };
  if (lastCourseId && courses.some(course => course.id === lastCourseId)) {
    return { kind: "course", courseId: lastCourseId, reason: "continued" };
  }
  const flags = await Promise.all(courses.map(course => hasMaterials(course.id).catch(() => false)));
  const indexed = courses.filter((_, index) => flags[index]);
  if (indexed.length === 1) return { kind: "course", courseId: indexed[0].id, reason: "only_indexed" };
  return { kind: "clarify", courses: indexed.length ? indexed : [...courses] };
}
