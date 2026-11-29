import "server-only";
import { createPublicKey, createVerify, type JsonWebKey } from "node:crypto";
import { CLASSROOM_PUSH_SCOPE } from "./scopes";

/**
 * Google Classroom push notifications. Classroom publishes course work changes to a Pub/Sub topic, and a push
 * subscription posts them to Kyu with a Google-signed OIDC token. Everything is off unless KYU_CLASSROOM_PUSH_TOPIC,
 * KYU_PUBSUB_PUSH_AUDIENCE and KYU_PUBSUB_PUSH_SERVICE_ACCOUNT are set.
 */
export type ClassroomPushConfig = { topic: string; audience: string; serviceAccount: string };

const TOPIC = /^projects\/[a-z][a-z0-9-]{4,28}[a-z0-9]\/topics\/[A-Za-z][\w.~+%-]{2,254}$/;
const RENEW_BEFORE_MS = 24 * 60 * 60_000;
const MAX_REGISTRATIONS_PER_SYNC = 20;

export function classroomPushConfig(env: Record<string, string | undefined> = process.env): ClassroomPushConfig | null {
  const topic = env.KYU_CLASSROOM_PUSH_TOPIC?.trim();
  const audience = env.KYU_PUBSUB_PUSH_AUDIENCE?.trim();
  const serviceAccount = env.KYU_PUBSUB_PUSH_SERVICE_ACCOUNT?.trim().toLowerCase();
  if (!topic || !TOPIC.test(topic) || !audience?.startsWith("https://") || !serviceAccount?.endsWith(".iam.gserviceaccount.com")) return null;
  return { topic, audience, serviceAccount };
}

/** Adds the push scope to a Google consent request when push notifications are configured. */
export function withPushScope(scopes: string[], env: Record<string, string | undefined> = process.env): string[] {
  return classroomPushConfig(env) && !scopes.includes(CLASSROOM_PUSH_SCOPE) ? [...scopes, CLASSROOM_PUSH_SCOPE] : scopes;
}

type Jwk = JsonWebKey & { kid?: string };
type KeyLookup = (kid: string) => Promise<Jwk | null>;

function decodeSegment(segment: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}

/** Checks the OIDC token Pub/Sub attaches to a push: RS256 by Google, for our audience, from our push service account. */
export async function verifyPushToken(authorization: string | null, config: ClassroomPushConfig, keyFor: KeyLookup, now = Date.now()): Promise<boolean> {
  const token = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(authorization ?? "")?.[1];
  if (!token) return false;
  const [head, body, signature] = token.split(".");
  const header = decodeSegment(head);
  const claims = decodeSegment(body);
  if (!header || !claims || header.alg !== "RS256" || typeof header.kid !== "string") return false;
  const jwk = await keyFor(header.kid).catch(() => null);
  if (!jwk) return false;
  let valid = false;
  try {
    valid = createVerify("RSA-SHA256").update(`${head}.${body}`).verify(createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(signature, "base64url"));
  } catch { return false; }
  const seconds = now / 1000;
  return valid
    && (claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com")
    && claims.aud === config.audience
    && typeof claims.email === "string" && claims.email.toLowerCase() === config.serviceAccount
    && claims.email_verified === true
    && typeof claims.exp === "number" && claims.exp > seconds - 60
    && (typeof claims.iat !== "number" || claims.iat < seconds + 300);
}

let cachedKeys: { keys: Jwk[]; until: number } | null = null;

/** Google's OIDC signing keys, cached for the time Google allows. */
export async function googleSigningKey(kid: string): Promise<Jwk | null> {
  if (!cachedKeys || cachedKeys.until < Date.now() || !cachedKeys.keys.some(key => key.kid === kid)) {
    const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return null;
    const body = await response.json() as { keys?: Jwk[] };
    const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get("cache-control") ?? "")?.[1] ?? 3600);
    cachedKeys = { keys: Array.isArray(body.keys) ? body.keys : [], until: Date.now() + Math.min(maxAge, 86_400) * 1000 };
  }
  return cachedKeys.keys.find(key => key.kid === kid) ?? null;
}

/** Reads the Classroom course ID out of a Pub/Sub push body. */
export function pushedCourseId(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const message = (body as { message?: { data?: unknown } }).message;
  if (typeof message?.data !== "string" || message.data.length > 4096) return null;
  const data = decodeSegment(message.data.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
  const resource = data?.resourceId;
  const courseId = resource && typeof resource === "object" ? (resource as { courseId?: unknown }).courseId : undefined;
  return typeof courseId === "string" && /^[0-9]{1,32}$/.test(courseId) ? courseId : null;
}

type Registration = { external_course_id: string; expires_at: string };

function service() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return { url, headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) } };
}

/**
 * Asks Classroom to publish course work changes for each course this account can see, renewing registrations a day
 * before their 7-day expiry. Skipped without the push scope, without configuration, or when registrations can't be read.
 */
export async function registerCourseWorkChanges(accountId: string, accessToken: string, scopes: readonly string[], courseIds: readonly string[], now = Date.now()) {
  const config = classroomPushConfig();
  const db = service();
  if (!config || !db || !scopes.includes(CLASSROOM_PUSH_SCOPE) || !courseIds.length) return;
  const read = await fetch(new URL(`/rest/v1/classroom_push_registrations?connected_account_id=eq.${accountId}&select=external_course_id,expires_at`, db.url), {
    headers: db.headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
  }).catch(() => null);
  if (!read?.ok) return;
  const current = new Map(((await read.json().catch(() => [])) as Registration[]).map(row => [row.external_course_id, Date.parse(row.expires_at)]));
  const due = [...new Set(courseIds)].filter(id => /^[0-9]{1,32}$/.test(id) && !((current.get(id) ?? 0) > now + RENEW_BEFORE_MS)).slice(0, MAX_REGISTRATIONS_PER_SYNC);
  const saved: Array<Record<string, string>> = [];
  for (const courseId of due) {
    const response = await fetch("https://classroom.googleapis.com/v1/registrations", {
      method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ feed: { feedType: "COURSE_WORK_CHANGES", courseWorkChangesInfo: { courseId } }, cloudPubsubTopic: { topicName: config.topic } }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8_000),
    }).catch(() => null);
    if (!response?.ok) continue;
    const registration = await response.json().catch(() => null) as { registrationId?: unknown; expiryTime?: unknown } | null;
    if (typeof registration?.registrationId !== "string" || typeof registration.expiryTime !== "string" || !Number.isFinite(Date.parse(registration.expiryTime))) continue;
    saved.push({ connected_account_id: accountId, external_course_id: courseId, registration_id: registration.registrationId, expires_at: registration.expiryTime });
  }
  if (!saved.length) return;
  await fetch(new URL("/rest/v1/classroom_push_registrations?on_conflict=connected_account_id,external_course_id", db.url), {
    method: "POST", headers: { ...db.headers, Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(saved),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
  }).catch(() => null);
}
