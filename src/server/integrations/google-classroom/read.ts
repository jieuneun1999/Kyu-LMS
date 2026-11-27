import { classroomPdfPosts, googleAttachments, type ClassroomPdfPostKind, type GoogleDiscovery } from "./material-discovery";

export type GoogleCourse = {
  externalId: string; name: string; section: string; state: string;
  ownerId: string | null; description: string;
  sourceUrl: string | null; createdAt: string | null; updatedAt: string | null;
};
export type GoogleWork = {
  externalId: string; courseExternalId: string; workId: string;
  title: string; description: string; workType: string; dueAt: string | null;
  sourceUrl: string | null; createdAt: string; updatedAt: string;
  submission: { id: string; state: string; updatedAt: string | null; late: boolean; observedAt?: string; submittedAt?: string | null } | null;
};
export type GoogleSnapshot = {
  courses: (GoogleCourse & { classroomRole: "student" | "teacher" })[];
  items: GoogleWork[]; completedCourseIds: string[];
  issues: { courseId: string | null; code: GoogleReadError["code"] }[];
};

export class GoogleReadError extends Error {
  readonly code: "RECONNECT_REQUIRED" | "FORBIDDEN" | "NOT_FOUND" | "RATE_LIMITED" | "UNAVAILABLE" | "INVALID_PROVIDER_DATA" | "LIMIT_EXCEEDED";
  constructor(code: GoogleReadError["code"]) {
    super("Google Classroom could not complete this read. Saved data has been retained.");
    this.code = code;
  }
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  return value as Record<string, unknown>;
}

function text(value: unknown, maximum: number, optional = false): string {
  if (optional && value === undefined) return "";
  if (typeof value !== "string" || (!optional && !value.trim()) || Array.from(value).length > maximum || /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(value)) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  return value;
}

function id(value: unknown) {
  const result = text(value, 256);
  if (!/^[A-Za-z0-9_-]+$/.test(result)) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  return result;
}

function timestamp(value: unknown, optional = false): string | null {
  if (optional && value === undefined) return null;
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const calendar = new Date(0);
  calendar.setUTCFullYear(year, month - 1, day);
  const hours = Number(value.slice(11, 13)), minutes = Number(value.slice(14, 16)), seconds = Number(value.slice(17, 19));
  if (year < 1 || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day || hours > 23 || minutes > 59 || seconds > 59) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  return new Date(value).toISOString();
}

function sourceUrl(value: unknown): string | null {
  if (value === undefined) return null;
  if (typeof value !== "string" || value.length > 4096) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  let url: URL;
  try { url = new URL(value); } catch { throw new GoogleReadError("INVALID_PROVIDER_DATA"); }
  if (url.origin !== "https://classroom.google.com" || url.username || url.password) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  return url.href;
}

export function googleWorkKey(courseId: string, workId: string) {
  return JSON.stringify([id(courseId), id(workId)]);
}

export function googleDueAt(date: unknown, time: unknown): string | null {
  if (date === undefined && time === undefined) return null;
  const d = record(date), t = record(time);
  const values = [d.year, d.month, d.day, t.hours ?? 0, t.minutes ?? 0, t.seconds ?? 0, t.nanos ?? 0];
  if (!values.every(v => typeof v === "number" && Number.isInteger(v))) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  const [year, month, day, hours, minutes, seconds, nanos] = values as number[];
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31 || hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59 || nanos < 0 || nanos > 999999999) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  const result = new Date(0);
  result.setUTCFullYear(year, month - 1, day);
  result.setUTCHours(hours, minutes, seconds, Math.floor(nanos / 1000000));
  if (result.getUTCMonth() !== month - 1 || result.getUTCDate() !== day) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  return result.toISOString();
}

export function parseGoogleCourse(value: unknown): GoogleCourse {
  const data = record(value);
  const state = text(data.courseState, 40);
  if (!["ACTIVE", "ARCHIVED", "PROVISIONED", "DECLINED", "SUSPENDED"].includes(state)) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  return { externalId: id(data.id), name: text(data.name, 750), section: text(data.section, 2800, true), state,
    ownerId: data.ownerId === undefined ? null : id(data.ownerId), description: text(data.description, 30000, true),
    sourceUrl: sourceUrl(data.alternateLink), createdAt: timestamp(data.creationTime, true), updatedAt: timestamp(data.updateTime, true) };
}

export function parseGoogleWork(value: unknown, courseId: string): GoogleWork | null {
  const data = record(value);
  if (data.state === "DRAFT" || data.state === "DELETED") return null;
  if (data.state !== "PUBLISHED") throw new GoogleReadError("INVALID_PROVIDER_DATA");
  if (id(data.courseId) !== courseId) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  const workId = id(data.id);
  const workType = text(data.workType, 40);
  if (!["ASSIGNMENT", "SHORT_ANSWER_QUESTION", "MULTIPLE_CHOICE_QUESTION"].includes(workType)) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  return { externalId: googleWorkKey(courseId, workId), courseExternalId: courseId, workId,
    title: text(data.title, 3000), description: text(data.description, 30000, true), workType,
    dueAt: googleDueAt(data.dueDate, data.dueTime), sourceUrl: sourceUrl(data.alternateLink),
    createdAt: timestamp(data.creationTime)!, updatedAt: timestamp(data.updateTime)!, submission: null };
}

function transitionTime(value: unknown) {
  const iso = timestamp(value)!;
  const fractional = typeof value === "string" ? /\.(\d+)/.exec(value)?.[1] : undefined;
  const remainder = fractional?.padEnd(9, "0").slice(3) ?? "0";
  return { iso, order: BigInt(Date.parse(iso)) * BigInt(1_000_000) + BigInt(remainder) };
}

function submissionTurnInTime(history: unknown): string | null {
  if (!Array.isArray(history)) return null;
  let turnInAt: ReturnType<typeof transitionTime> | undefined;
  let reopenedAt: bigint | undefined;
  try {
    for (const entry of history) {
      const value = record(entry).stateHistory;
      if (value === undefined) continue;
      const transition = record(value);
      switch (transition.state) {
        case "TURNED_IN": {
          const time = transitionTime(transition.stateTimestamp);
          if (!turnInAt || time.order > turnInAt.order) turnInAt = time;
          break;
        }
        case "CREATED":
        case "RECLAIMED_BY_STUDENT": {
          const time = transitionTime(transition.stateTimestamp).order;
          if (reopenedAt === undefined || time > reopenedAt) reopenedAt = time;
          break;
        }
      }
    }
  } catch (error) {
    if (!(error instanceof GoogleReadError)) throw error;
    return null;
  }
  return turnInAt && (reopenedAt === undefined || turnInAt.order > reopenedAt) ? turnInAt.iso : null;
}

function parseSubmission(value: unknown, courseId: string, observedAt: string) {
  const data = record(value);
  if (id(data.courseId) !== courseId) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  const state = text(data.state, 40);
  if (!["NEW", "CREATED", "TURNED_IN", "RETURNED", "RECLAIMED_BY_STUDENT"].includes(state) || (data.late !== undefined && typeof data.late !== "boolean")) throw new GoogleReadError("INVALID_PROVIDER_DATA");
  const submission: NonNullable<GoogleWork["submission"]> = {
    id: id(data.id), state, updatedAt: timestamp(data.updateTime, true), late: data.late === true,
  };
  if (state === "TURNED_IN" || state === "RETURNED") {
    submission.observedAt = observedAt;
    submission.submittedAt = submissionTurnInTime(data.submissionHistory);
  }
  return { workId: id(data.courseWorkId), submission };
}

export class GoogleClassroomReader {
  private token: string;
  private transport: typeof fetch;
  private pause: (ms: number) => Promise<void>;
  private deadline: number;
  private requests = 0;

  constructor(token: string, transport: typeof fetch = fetch, pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))) {
    this.token = token;
    this.transport = transport;
    this.pause = pause;
    this.deadline = Date.now() + 90000;
  }

  private async request(url: URL) {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (++this.requests > 200 || Date.now() >= this.deadline) throw new GoogleReadError("LIMIT_EXCEEDED");
      let response: Response;
      try {
        response = await this.transport(url, { method: "GET", headers: { Authorization: `Bearer ${this.token}` },
          redirect: "error", cache: "no-store", signal: AbortSignal.timeout(Math.max(1, Math.min(12000, this.deadline - Date.now()))) });
      } catch { throw new GoogleReadError("UNAVAILABLE"); }
      if (response.status === 401) throw new GoogleReadError("RECONNECT_REQUIRED");
      if (response.status === 403) throw new GoogleReadError("FORBIDDEN");
      if (response.status === 404) throw new GoogleReadError("NOT_FOUND");
      if (response.status === 429 || response.status >= 500) {
        if (attempt === 2) throw new GoogleReadError(response.status === 429 ? "RATE_LIMITED" : "UNAVAILABLE");
        const retryAfter = Number(response.headers.get("retry-after"));
        const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(3000, retryAfter * 1000) : 250 * (2 ** attempt);
        await response.body?.cancel();
        await this.pause(delay);
        continue;
      }
      if (!response.ok) throw new GoogleReadError("UNAVAILABLE");
      try {
        const reader = response.body?.getReader();
        if (!reader) throw new Error();
        let size = 0, content = "";
        const decoder = new TextDecoder("utf-8", { fatal: true });
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 4_000_000) { await reader.cancel(); throw new Error(); }
          content += decoder.decode(value, { stream: true });
        }
        return record(JSON.parse(content + decoder.decode()));
      } catch { throw new GoogleReadError("INVALID_PROVIDER_DATA"); }
    }
    throw new GoogleReadError("UNAVAILABLE");
  }

  private async pages(path: string, field: string, query: Record<string, string>) {
    const values: unknown[] = [], tokens = new Set<string>();
    let token = "";
    do {
      const url = new URL(`https://classroom.googleapis.com/v1/${path}`);
      url.search = new URLSearchParams({ ...query, pageSize: "100", ...(token ? { pageToken: token } : {}) }).toString();
      const page = await this.request(url);
      const entries = page[field] ?? [];
      if (!Array.isArray(entries)) throw new GoogleReadError("INVALID_PROVIDER_DATA");
      values.push(...entries);
      if (values.length > 10000) throw new GoogleReadError("LIMIT_EXCEEDED");
      token = text(page.nextPageToken, 4096, true);
      if (token && tokens.has(token)) throw new GoogleReadError("INVALID_PROVIDER_DATA");
      tokens.add(token);
    } while (token);
    return values;
  }

  async publishedPdfCandidates(courseId: string, kind: ClassroomPdfPostKind) {
    const { endpoint, field, states } = classroomPdfPosts[kind];
    const posted = await this.pages(`courses/${encodeURIComponent(courseId)}/${endpoint}`, field, { [states]: "PUBLISHED" });
    return posted.flatMap(value => googleAttachments(value, courseId, kind));
  }

  async snapshot(discovery?: GoogleDiscovery): Promise<GoogleSnapshot> {
    const courses = (await this.pages("courses", "courses", { studentId: "me" })).map(parseGoogleCourse);
    const studentIds = new Set(courses.map(course => course.externalId));
    if (studentIds.size !== courses.length) throw new GoogleReadError("INVALID_PROVIDER_DATA");
    const result: GoogleSnapshot = {
      courses: courses.map(course => ({ ...course, classroomRole: "student" })),
      items: [], issues: [], completedCourseIds: [],
    };
    for (const course of courses) {
      if (course.state !== "ACTIVE") continue;
      try {
        const path = `courses/${encodeURIComponent(course.externalId)}`;
        const records = await this.pages(`${path}/courseWork`, "courseWork", { courseWorkStates: "PUBLISHED" });
        const items = records.map(value => parseGoogleWork(value, course.externalId)).filter((value): value is GoogleWork => value !== null);
        if (new Set(items.map(i => i.externalId)).size !== items.length) throw new GoogleReadError("INVALID_PROVIDER_DATA");
        try {
          const observedAt = new Date().toISOString();
          const submissions = (await this.pages(`courses/${encodeURIComponent(course.externalId)}/courseWork/-/studentSubmissions`, "studentSubmissions", { userId: "me" })).map(value => parseSubmission(value, course.externalId, observedAt));
          const byWork = new Map(submissions.map(s => [s.workId, s.submission]));
          if (byWork.size !== submissions.length) throw new GoogleReadError("INVALID_PROVIDER_DATA");
          for (const item of items) item.submission = byWork.get(item.workId) ?? null;
        } catch (error) {
          if (!(error instanceof GoogleReadError) || error.code === "RECONNECT_REQUIRED") throw error;
          result.issues.push({ courseId: course.externalId, code: error.code });
        }
        if (result.items.length + items.length > 10000) throw new GoogleReadError("LIMIT_EXCEEDED");
        result.items.push(...items);
        result.completedCourseIds.push(course.externalId);
        if (discovery) {
          discovery.materials.push(...records.flatMap(value => googleAttachments(value, course.externalId, "assignment")));
          discovery.completed.push({ courseId: course.externalId, kind: "assignment" });
          for (const [requiredScope, endpoint, field, stateParam, kind] of [
            ["classroom.courseworkmaterials.readonly", "courseWorkMaterials", "courseWorkMaterial", "courseWorkMaterialStates", "material"],
            ["classroom.announcements.readonly", "announcements", "announcements", "announcementStates", "announcement"],
          ] as const) {
            if (!discovery.scopes.includes(`https://www.googleapis.com/auth/${requiredScope}`)) continue;
            const posted = await this.pages(`${path}/${endpoint}`, field, { [stateParam]: "PUBLISHED" }).catch(() => null);
            if (!posted) continue;
            discovery.materials.push(...posted.flatMap(value => googleAttachments(value, course.externalId, kind)));
            discovery.completed.push({ courseId: course.externalId, kind });
          }
        }
      } catch (error) {
        if (!(error instanceof GoogleReadError) || error.code === "RECONNECT_REQUIRED") throw error;
        result.issues.push({ courseId: course.externalId, code: error.code });
      }
    }
    try {
      const teaching = (await this.pages("courses", "courses", { teacherId: "me" })).map(parseGoogleCourse);
      if (new Set(teaching.map(course => course.externalId)).size !== teaching.length) throw new GoogleReadError("INVALID_PROVIDER_DATA");
      for (const course of teaching) {
        if (studentIds.has(course.externalId)) continue;
        result.courses.push({ ...course, classroomRole: "teacher" });
        if (course.state === "ACTIVE") result.completedCourseIds.push(course.externalId);
      }
    } catch (error) {
      if (!(error instanceof GoogleReadError) || error.code === "RECONNECT_REQUIRED") throw error;
      result.issues.push({ courseId: null, code: error.code });
    }
    return result;
  }
}
