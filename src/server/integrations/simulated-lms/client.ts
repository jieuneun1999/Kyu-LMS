import "server-only";
import { parseRetryAfterHeader } from "@/server/sync/service";
import { SimulatedLmsError } from "./config";
import { parseSimulatedGrade, type SimulatedGrade } from "@/features/simulated-lms/contract";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
type Json = Record<string, unknown>;

export class SimulatedLmsRateLimitError extends SimulatedLmsError {
  readonly retryAfterSeconds: number | null;
  constructor(retryAfterSeconds: number | null = null) {
    super("UNAVAILABLE", "The simulated LMS is rate-limiting requests. Saved records have been retained.", 429);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export type CbCourse = { id: string; title: string; code: string; section: string; description: string; status: string; webUrl: string };
export type CbAssignment = { id: string; courseId: string; title: string; description: string; dueAt: string; maxPoints: number | null; version: number; createdAt: string; updatedAt: string; webUrl: string };
export type CbMaterial = { id: string; courseId: string; assignmentId: string | null; title: string; description: string; category: string; mimeType: string; fileName: string | null; version: number; sha256: string | null; sizeBytes: number | null; createdAt: string; updatedAt: string };
export type CbAnnouncement = { id: string; courseId: string; title: string; body: string; publishedAt: string; updatedAt: string };
export type CbSubmission = {
  id: string; assignmentId: string; studentId: string; status: "assigned" | "turned_in" | "returned"; late: boolean;
  submittedAt: string | null; returnedAt: string | null; feedback: { text: string; at: string } | null;
  attachment: { fileName: string; mimeType: string; sizeBytes: number; sha256: string } | null; version: number; simulated: true;
  grade: SimulatedGrade | null;
};

function obj(v: unknown): Json {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new SimulatedLmsError("UNAVAILABLE", "The simulated LMS returned an unexpected response.");
  return v as Json;
}
const str = (v: unknown, max = 10_000) => typeof v === "string" && v.length <= max;
function uuid(v: unknown) { if (typeof v !== "string" || !UUID.test(v)) throw new SimulatedLmsError("UNAVAILABLE", "The simulated LMS returned an invalid identifier."); return v; }
function list<T>(body: Json, key: string, check: (x: Json) => T): T[] {
  const value = body[key];
  if (!Array.isArray(value)) throw new SimulatedLmsError("UNAVAILABLE", "The simulated LMS returned an unexpected response.");
  return value.map((x) => check(obj(x)));
}

const course = (c: Json): CbCourse => {
  uuid(c.id);
  if (!str(c.title, 200) || !str(c.code, 40) || !str(c.webUrl, 500)) throw new SimulatedLmsError("UNAVAILABLE");
  return c as unknown as CbCourse;
};
const assignment = (a: Json): CbAssignment => {
  uuid(a.id); uuid(a.courseId);
  if (!str(a.title, 300) || !str(a.description) || !str(a.dueAt, 40) || Number.isNaN(Date.parse(a.dueAt as string))) throw new SimulatedLmsError("UNAVAILABLE");
  return a as unknown as CbAssignment;
};
const material = (m: Json): CbMaterial => { uuid(m.id); uuid(m.courseId); if (!str(m.title, 300)) throw new SimulatedLmsError("UNAVAILABLE"); return m as unknown as CbMaterial; };
const announcement = (n: Json): CbAnnouncement => { uuid(n.id); uuid(n.courseId); if (!str(n.title, 300) || !str(n.body)) throw new SimulatedLmsError("UNAVAILABLE"); return n as unknown as CbAnnouncement; };
export const submission = (s: Json): CbSubmission => {
  uuid(s.id); uuid(s.assignmentId); uuid(s.studentId);
  if (s.simulated !== true || !["assigned", "turned_in", "returned"].includes(s.status as string)) throw new SimulatedLmsError("UNAVAILABLE");
  return { ...s, grade: s.status === "returned" ? parseSimulatedGrade(s.grade) : null } as unknown as CbSubmission;
};

export function submissionFeedbackMetadata(s: CbSubmission) {
  return s.grade ? { ...s.feedback, grade: s.grade } : s.feedback;
}

type ClientOptions = {
  signal?: AbortSignal;
  transport?: typeof fetch;
  pause?: (ms: number, signal?: AbortSignal) => Promise<void>;
};

const defaultPause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });

/** Thin authenticated REST client. Every body must identify itself as a simulation, or Kyu refuses it. */
export class CourseBridgeClient {
  private readonly base: string;
  private readonly token: string;
  private readonly signal?: AbortSignal;
  private readonly transport: typeof fetch;
  private readonly pause: (ms: number, signal?: AbortSignal) => Promise<void>;

  constructor(baseUrl: string, accessToken: string, options: ClientOptions = {}) {
    this.base = baseUrl;
    this.token = accessToken;
    this.signal = options.signal;
    this.transport = options.transport ?? fetch;
    this.pause = options.pause ?? defaultPause;
  }

  private async call(path: string, init: RequestInit = {}): Promise<{ status: number; body: Json }> {
    const method = (init.method ?? "GET").toUpperCase();
    const maxAttempts = method === "GET" || method === "HEAD" ? 3 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      this.signal?.throwIfAborted();
      let response: Response;
      try {
        const timeout = AbortSignal.timeout(20_000);
        const signal = this.signal ? AbortSignal.any([this.signal, timeout]) : timeout;
        response = await this.transport(new URL(path, this.base), {
          ...init,
          headers: { Accept: "application/json", Authorization: `Bearer ${this.token}`, ...(init.headers ?? {}) },
          cache: "no-store",
          redirect: "error",
          signal,
        });
      } catch (error) {
        if (this.signal?.aborted) throw error;
        if (attempt + 1 < maxAttempts) {
          await this.pause(250 * (2 ** attempt), this.signal);
          continue;
        }
        throw new SimulatedLmsError("UNAVAILABLE");
      }

      if (response.status === 401) throw new SimulatedLmsError("RECONNECT_REQUIRED");
      if (response.status === 429 || response.status >= 500) {
        const retryAfterSeconds = parseRetryAfterHeader(response.headers.get("retry-after"));
        await response.body?.cancel().catch(() => {});
        if (attempt + 1 < maxAttempts) {
          const delayMs = retryAfterSeconds !== null ? Math.min(3_000, retryAfterSeconds * 1000) : 250 * (2 ** attempt);
          await this.pause(delayMs, this.signal);
          continue;
        }
        if (response.status === 429) throw new SimulatedLmsRateLimitError(retryAfterSeconds);
        throw new SimulatedLmsError("UNAVAILABLE");
      }

      const body = obj(await response.json().catch(() => ({})));
      if (!response.ok) {
        const error = typeof body.error === "object" && body.error ? (body.error as Json) : {};
        const message = typeof error.message === "string" && error.message.length <= 300 ? error.message : undefined;
        throw new SimulatedLmsError("PROVIDER_REJECTED", message, response.status === 404 || response.status === 403 ? response.status : 422);
      }
      const provider = obj(body.provider);
      if (provider.mode !== "simulation" || provider.style !== "teams_style") throw new SimulatedLmsError("UNAVAILABLE", "The connected service did not identify itself as a simulation.");
      return { status: response.status, body };
    }
    throw new SimulatedLmsError("UNAVAILABLE");
  }

  async me() {
    const { body } = await this.call("/api/v1/me");
    const student = obj(body.student);
    return { id: uuid(student.id), displayName: str(student.displayName, 200) ? (student.displayName as string) : "Simulated student" };
  }
  async courses() { return list((await this.call("/api/v1/courses")).body, "courses", course); }
  async assignments(courseId: string) { return list((await this.call(`/api/v1/courses/${uuid(courseId)}/assignments`)).body, "assignments", assignment); }
  async materials(courseId: string) { return list((await this.call(`/api/v1/courses/${uuid(courseId)}/materials`)).body, "materials", material); }
  async announcements(courseId: string) { return list((await this.call(`/api/v1/courses/${uuid(courseId)}/announcements`)).body, "announcements", announcement); }
  async submissions() { return list((await this.call("/api/v1/student/submissions")).body, "submissions", submission); }
  /** Joins a class for the token's own student. A 403 means the grant predates class joining. */
  async enroll(joinCode: string) {
    try {
      const { body } = await this.call("/api/v1/enrollments", {
        method: "POST", body: JSON.stringify({ joinCode }), headers: { "Content-Type": "application/json" },
      });
      return { course: course(obj(body.course)), alreadyEnrolled: body.alreadyEnrolled === true };
    } catch (error) {
      if (error instanceof SimulatedLmsRateLimitError) throw new SimulatedLmsError("PROVIDER_REJECTED", "Too many class code attempts. Wait a few minutes and try again.", 429);
      if (error instanceof SimulatedLmsError && error.code === "PROVIDER_REJECTED" && error.status === 403) throw new SimulatedLmsError("PERMISSION_REQUIRED");
      throw error;
    }
  }
  async submission(id: string) { return submission(obj((await this.call(`/api/v1/student/submissions/${uuid(id)}`)).body.submission)); }
  async submit(assignmentId: string, file: File, idempotencyKey: string) {
    const form = new FormData();
    form.set("assignmentId", uuid(assignmentId));
    form.set("file", file, file.name);
    const { body } = await this.call("/api/v1/student/submissions", { method: "POST", body: form, headers: { "Idempotency-Key": idempotencyKey } });
    return submission(obj(body.submission));
  }
}

/** Token endpoint helpers (client is public; PKCE protects the code). */
export async function tokenRequest(baseUrl: string, params: Record<string, string>) {
  let response: Response;
  try {
    response = await fetch(new URL("/oauth/token", baseUrl), {
      method: "POST", body: new URLSearchParams(params), headers: { Accept: "application/json" },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new SimulatedLmsError("UNAVAILABLE");
  }
  const data = obj(await response.json().catch(() => ({})));
  if (response.status === 400 || response.status === 401) throw new SimulatedLmsError("RECONNECT_REQUIRED");
  if (!response.ok) throw new SimulatedLmsError("UNAVAILABLE");
  if (typeof data.access_token !== "string" || typeof data.refresh_token !== "string" || data.token_type !== "Bearer" ||
    typeof data.expires_in !== "number" || typeof data.scope !== "string") throw new SimulatedLmsError("UNAVAILABLE");
  return { accessToken: data.access_token, refreshToken: data.refresh_token, expiresAt: Date.now() + data.expires_in * 1000, scopes: data.scope.split(" ").filter(Boolean) };
}

export async function revokeRequest(baseUrl: string, clientId: string, token: string) {
  try {
    const response = await fetch(new URL("/oauth/revoke", baseUrl), {
      method: "POST", body: new URLSearchParams({ token, client_id: clientId }), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
    });
    return response.ok ? "revoked" as const : "provider_refused" as const;
  } catch {
    return "provider_unreachable" as const;
  }
}
