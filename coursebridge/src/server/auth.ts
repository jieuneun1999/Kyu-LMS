import "server-only";
import { cookies } from "next/headers.js";
import { asService, asUserInTransaction, one } from "./db.ts";
import { hashPassword, randomToken, sha256, verifyPassword } from "./crypto.ts";
import { publicUrl } from "./config.ts";

export const SESSION_COOKIE = "cb_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const REGISTER_WINDOW_S = 15 * 60;
const REGISTER_IP_LIMIT = 10;
const REGISTER_EMAIL_LIMIT = 5;

export type AuthErrorCode = "VALIDATION_FAILED" | "EMAIL_TAKEN" | "INVALID_JOIN_CODE" | "RATE_LIMITED" | "FORBIDDEN";

export class AuthError extends Error {
  code: AuthErrorCode;
  status: number;
  fields?: Record<string, string>;
  constructor(code: AuthErrorCode, message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

export type Person = { id: string; email: string; role: "teacher" | "student"; displayName: string };

type PersonRow = { id: string; email: string; role: "teacher" | "student"; display_name: string; password_hash: string };

const toPerson = (r: PersonRow): Person => ({ id: r.id, email: r.email, role: r.role, displayName: r.display_name });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const JOIN_CODE_RE = /^[A-Z2-9]{6}$/;

/** Counts one attempt against a fixed window and reports whether the key is now over its limit. */
export async function hitRateLimit(key: string, limit: number, windowSeconds = REGISTER_WINDOW_S): Promise<boolean> {
  const row = await asService((tx) =>
    one<{ attempts: number }>(
      tx,
      `insert into cb_auth_rate_limits (key, attempts, window_started_at)
       values ($1, 1, now())
       on conflict (key) do update set
         attempts = case
           when cb_auth_rate_limits.window_started_at <= now() - make_interval(secs => $2) then 1
           else cb_auth_rate_limits.attempts + 1
         end,
         window_started_at = case
           when cb_auth_rate_limits.window_started_at <= now() - make_interval(secs => $2) then now()
           else cb_auth_rate_limits.window_started_at
         end
       returning attempts`,
      [key, windowSeconds],
    ),
  );
  return (row?.attempts ?? 1) > limit;
}

export type RegisterStudentInput = {
  displayName: unknown;
  email: unknown;
  password: unknown;
  joinCode?: unknown;
  rateKey?: string;
};

/**
 * Self-service registration strictly for students (`role = 'student'`).
 * When an optional `joinCode` is supplied, validates and enrolls atomically so an invalid code rolls back account creation.
 */
export async function registerStudent(input: RegisterStudentInput): Promise<{ person: Person; enrolledCourseCount: number }> {
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
  if (displayName.length < 1 || displayName.length > 120) {
    throw new AuthError("VALIDATION_FAILED", "Full name must be 1-120 characters.", 400, { displayName: "Required (1-120 characters)" });
  }
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    throw new AuthError("VALIDATION_FAILED", "Enter a valid email address.", 400, { email: "Valid email required" });
  }
  const password = typeof input.password === "string" ? input.password : "";
  if (password.length < 8 || password.length > 128 || password.trim().length === 0) {
    throw new AuthError("VALIDATION_FAILED", "Password must be 8-128 characters.", 400, { password: "Must be 8-128 characters" });
  }
  const rawJoinCode = typeof input.joinCode === "string" ? input.joinCode.trim().toUpperCase() : "";
  if (rawJoinCode && !JOIN_CODE_RE.test(rawJoinCode)) {
    throw new AuthError("VALIDATION_FAILED", "Join codes are 6 letters or digits.", 400, { joinCode: "6-character code (A-Z, 2-9)" });
  }

  const ipKey = `reg:ip:${sha256(input.rateKey || "unknown").slice(0, 48)}`;
  const emailKey = `reg:email:${sha256(email).slice(0, 48)}`;
  if ((await hitRateLimit(ipKey, REGISTER_IP_LIMIT)) || (await hitRateLimit(emailKey, REGISTER_EMAIL_LIMIT))) {
    throw new AuthError("RATE_LIMITED", "Too many registration attempts. Wait a few minutes and try again.", 429);
  }

  const passwordHash = await hashPassword(password);
  return asService(async (tx) => {
    let row: PersonRow | null;
    try {
      row = await one<PersonRow>(
        tx,
        `insert into cb_people (email, password_hash, role, display_name)
         values ($1, $2, 'student', $3)
         returning id, email, role, display_name, password_hash`,
        [email, passwordHash, displayName],
      );
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : "";
      if (code === "23505" || /duplicate|unique/i.test(msg)) {
        throw new AuthError("EMAIL_TAKEN", "An account with that email already exists. Sign in instead.", 409, { email: "Already registered" });
      }
      throw err;
    }
    if (!row) throw new Error("Failed to create student account");

    let enrolledCourseCount = 0;
    if (rawJoinCode) {
      const joined = await asUserInTransaction(tx, row.id, (utx) =>
        one<{ id: string | null }>(utx, "select cb_join_class($1) as id", [rawJoinCode]),
      );
      if (!joined?.id) {
        throw new AuthError("INVALID_JOIN_CODE", "No active class uses that code.", 404, { joinCode: "Invalid join code" });
      }
      enrolledCourseCount = 1;
    }
    return { person: toPerson(row), enrolledCourseCount };
  });
}

const LOGIN_IP_LIMIT = 30;
const LOGIN_EMAIL_LIMIT = 10;

/** Throttles sign-in attempts per address and per email before any password work happens. */
export async function loginThrottled(email: string, rateKey: string): Promise<boolean> {
  const ipKey = `login:ip:${sha256(rateKey || "unknown").slice(0, 48)}`;
  const emailKey = `login:email:${sha256(email.trim().toLowerCase()).slice(0, 48)}`;
  return (await hitRateLimit(ipKey, LOGIN_IP_LIMIT)) || (await hitRateLimit(emailKey, LOGIN_EMAIL_LIMIT));
}

export function clientRateKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  const raw = fwd ? fwd.split(",")[0]?.trim() : req.headers.get("x-real-ip")?.trim();
  return raw || "unknown";
}

export async function authenticate(email: string, password: string): Promise<Person | null> {
  const row = await asService((tx) =>
    one<PersonRow>(tx, "select * from cb_people where email = $1", [email.trim().toLowerCase()]),
  );
  // Constant-ish work on unknown accounts so timing does not reveal which emails exist.
  if (!row) {
    await verifyPassword(password, "scrypt$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
    return null;
  }
  return (await verifyPassword(password, row.password_hash)) ? toPerson(row) : null;
}

export async function startSession(personId: string): Promise<void> {
  const token = randomToken();
  await asService((tx) =>
    tx.query("insert into cb_sessions (token_hash, person_id, expires_at) values ($1, $2, now() + make_interval(secs => $3))", [
      sha256(token),
      personId,
      SESSION_TTL_MS / 1000,
    ]),
  );
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: publicUrl().startsWith("https://"),
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await asService((tx) => tx.query("delete from cb_sessions where token_hash = $1", [sha256(token)]));
  jar.delete(SESSION_COOKIE);
}

export async function currentPerson(): Promise<Person | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await asService((tx) =>
    one<PersonRow>(
      tx,
      `select p.* from cb_sessions s join cb_people p on p.id = s.person_id
        where s.token_hash = $1 and s.expires_at > now()`,
      [sha256(token)],
    ),
  );
  return row ? toPerson(row) : null;
}
