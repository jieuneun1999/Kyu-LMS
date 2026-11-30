import "server-only";
import { createHash } from "node:crypto";
import type { ClassCheck, ClassFeed } from "@/server/sync/class-watch";
import { parseRetryAfterHeader } from "@/server/sync/service";
import {
  CLASSROOM_ANNOUNCEMENTS_READ_SCOPE, CLASSROOM_MATERIALS_READ_SCOPE, CLASSROOM_STUDENT_SUBMISSIONS_READ_SCOPE,
  CLASSROOM_STUDENT_WORK_READ_SCOPE, CLASSROOM_TEACHER_WORK_READ_SCOPE, CLASSROOM_TEACHER_WORK_WRITE_SCOPE,
} from "./scopes";

/** Enough of the newest posts to notice one being added, edited or removed. */
const NEWEST = 5;
const MAX_BYTES = 20_000;

type Feed = { name: ClassFeed; endpoint: string; field: string; states: string; scopes: (teacher: boolean) => readonly string[] };

const STUDENT_WORK = [
  CLASSROOM_STUDENT_WORK_READ_SCOPE, CLASSROOM_STUDENT_SUBMISSIONS_READ_SCOPE, "https://www.googleapis.com/auth/classroom.coursework.me",
];
const TEACHER_WORK = [CLASSROOM_TEACHER_WORK_READ_SCOPE, CLASSROOM_TEACHER_WORK_WRITE_SCOPE];

const FEEDS: readonly Feed[] = [
  { name: "work", endpoint: "courseWork", field: "courseWork", states: "courseWorkStates", scopes: (teacher) => (teacher ? TEACHER_WORK : STUDENT_WORK) },
  { name: "materials", endpoint: "courseWorkMaterials", field: "courseWorkMaterial", states: "courseWorkMaterialStates", scopes: () => [CLASSROOM_MATERIALS_READ_SCOPE] },
  { name: "announcements", endpoint: "announcements", field: "announcements", states: "announcementStates", scopes: () => [CLASSROOM_ANNOUNCEMENTS_READ_SCOPE] },
];

type FeedResult = { signature: string } | { problem: NonNullable<ClassCheck["problem"]>; retryAfterMs?: number };

async function readFeed(feed: Feed, courseId: string, accessToken: string, transport: typeof fetch): Promise<FeedResult> {
  const url = new URL(`https://classroom.googleapis.com/v1/courses/${courseId}/${feed.endpoint}`);
  url.search = new URLSearchParams({
    [feed.states]: "PUBLISHED", orderBy: "updateTime desc", pageSize: String(NEWEST), fields: `${feed.field}(id,updateTime)`,
  }).toString();
  try {
    const response = await transport(url, {
      method: "GET", headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
    });
    if (response.status === 429) {
      const seconds = parseRetryAfterHeader(response.headers.get("retry-after"));
      return { problem: "rate_limited", ...(seconds ? { retryAfterMs: seconds * 1000 } : {}) };
    }
    if ([401, 403, 404].includes(response.status)) return { problem: "denied" };
    if (!response.ok) return { problem: "error" };
    const text = await response.text();
    if (text.length > MAX_BYTES) return { problem: "error" };
    const posts = (JSON.parse(text) as Record<string, unknown>)[feed.field] ?? [];
    if (!Array.isArray(posts)) return { problem: "error" };
    const seen = posts.map((post: { id?: unknown; updateTime?: unknown }) => [String(post.id), String(post.updateTime)]);
    return { signature: createHash("sha256").update(JSON.stringify(seen)).digest("base64url") };
  } catch {
    return { problem: "error" };
  }
}

/**
 * Looks at a class's newest posts with one read-only request per permitted feed. It reads only IDs and update times
 * and never retries: the next tick is the retry, and the one-minute sync is the backup.
 */
export async function checkClassroomCourse(
  target: { courseId: string; teacher: boolean; scopes: readonly string[]; accessToken: string },
  options: { transport?: typeof fetch } = {},
): Promise<ClassCheck> {
  if (!/^[0-9]{1,32}$/.test(target.courseId)) return { feeds: {}, problem: "denied" };
  const allowed = FEEDS.filter((feed) => feed.scopes(target.teacher).some((scope) => target.scopes.includes(scope)));
  if (!allowed.length) return { feeds: {}, problem: "denied" };

  const results = await Promise.all(allowed.map((feed) => readFeed(feed, target.courseId, target.accessToken, options.transport ?? fetch)));
  const feeds: ClassCheck["feeds"] = {};
  results.forEach((result, i) => { if ("signature" in result) feeds[allowed[i].name] = result.signature; });

  const problems = results.filter((result) => "problem" in result);
  const limited = problems.filter((result) => result.problem === "rate_limited");
  if (limited.length) {
    const retryAfterMs = Math.max(0, ...limited.map((result) => result.retryAfterMs ?? 0));
    return { feeds, problem: "rate_limited", ...(retryAfterMs ? { retryAfterMs } : {}) };
  }
  if (problems.some((result) => result.problem === "error")) return { feeds, problem: "error" };
  // One closed feed is normal. Only give up on this account when it can read none of them.
  return Object.keys(feeds).length ? { feeds } : { feeds, problem: "denied" };
}
