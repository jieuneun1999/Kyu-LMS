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

/** Edit distance, stopping early once it exceeds `limit`. */
function withinEdits(a: string, b: string, limit: number): boolean {
  if (Math.abs(a.length - b.length) > limit) return false;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    if (Math.min(...row) > limit) return false;
    previous = row;
  }
  return previous[b.length] <= limit;
}

const significantWords = (name: string) => name.toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length >= 4 && !STOP.has(word));

/**
 * How many of a course name's significant words the question contains, allowing one typo in words of five or more
 * letters and two in words of nine or more. A course counts as named when two words match, or its one long word does.
 */
function partialNameScore(words: readonly string[], course: ResolvableCourse): number {
  const nameWords = significantWords(course.name);
  const matched = nameWords.filter(target => words.some(word =>
    word === target || (target.length >= 5 && word.length >= 4 && withinEdits(word, target, target.length >= 9 ? 2 : 1))));
  const needed = nameWords.length === 1 ? (nameWords[0].length >= 6 ? 1 : Infinity) : 2;
  return matched.length >= needed ? matched.length : 0;
}

/** The single course the question names, or null when it names none or more than one. */
export function courseNamedIn(question: string, courses: readonly ResolvableCourse[]): string | null {
  const text = ` ${question.toLowerCase().replace(/\s+/g, " ")} `;
  const hits = courses.filter(course => courseAliases(course).some(alias =>
    new RegExp(`(^|[^a-z0-9])${escape(alias)}([^a-z0-9]|$)`).test(text)));
  if (hits.length === 1) return hits[0].id;
  if (hits.length > 1) return null;
  const words = text.split(/[^a-z0-9]+/).filter(Boolean);
  const scored = courses.map(course => ({ id: course.id, score: partialNameScore(words, course) })).filter(entry => entry.score > 0);
  const best = Math.max(0, ...scored.map(entry => entry.score));
  const top = scored.filter(entry => entry.score === best);
  return top.length === 1 ? top[0].id : null;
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
