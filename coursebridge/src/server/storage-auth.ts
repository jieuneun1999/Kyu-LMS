import "server-only";

export type StorageConfig = { origin: string; publishableKey: string; email: string; password: string; userId: string };
type CachedToken = { value: string; expiresAt: number };
const object = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const unavailable = () => new Error("CourseBridge Storage identity is unavailable");

function jwtClaims(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const value: unknown = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return object(value) ? value : null;
  } catch { return null; }
}

export function createStorageSession(config: StorageConfig, transport = fetch, clock = Date.now) {
  const { origin, publishableKey, email, password, userId } = config;
  const url = new URL(origin);
  const local = process.env.NODE_ENV !== "production" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (url.origin !== origin || (url.protocol !== "https:" && !(local && url.protocol === "http:"))) throw new Error("CourseBridge Storage requires an HTTPS origin");
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey) && jwtClaims(publishableKey)?.role !== "anon") {
    throw new Error("CourseBridge Storage requires a publishable key, never a privileged service key");
  }
  if (!email.includes("@") || password.length < 16 || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(userId)) throw unavailable();
  let cached: CachedToken | undefined;
  let pending: Promise<string> | undefined;
  async function authenticate() {
    const response = await transport(new URL("/auth/v1/token?grant_type=password", origin), {
      method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }), redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8_000),
    }).catch(() => null);
    if (!response?.ok) { await response?.body?.cancel(); throw unavailable(); }
    const value: unknown = await response.json().catch(() => null);
    if (!object(value) || typeof value.access_token !== "string" || value.access_token.length > 16_000 ||
        typeof value.expires_in !== "number" || !Number.isFinite(value.expires_in) || value.expires_in < 60 ||
        !object(value.user) || value.user.id !== userId || !object(value.user.app_metadata) || value.user.app_metadata.coursebridge_storage !== true) throw unavailable();
    // Supabase's authenticated token endpoint is the issuer; this check prevents an accidental privileged identity binding.
    const claims = jwtClaims(value.access_token);
    if (claims?.role !== "authenticated" || claims.sub !== userId || typeof claims.exp !== "number" ||
        !object(claims.app_metadata) || claims.app_metadata.coursebridge_storage !== true) throw unavailable();
    const expiresAt = Math.min(claims.exp * 1000, clock() + Math.min(value.expires_in, 3600) * 1000) - 30_000;
    if (!Number.isFinite(expiresAt) || expiresAt <= clock()) throw unavailable();
    cached = { value: value.access_token, expiresAt };
    return cached.value;
  }
  return { async token() {
    if (cached && cached.expiresAt > clock()) return cached.value;
    if (!pending) pending = authenticate().finally(() => { pending = undefined; });
    return pending;
  } };
}

let active: { config: StorageConfig; session: ReturnType<typeof createStorageSession> } | undefined;

export function storageToken() {
  const config: StorageConfig = {
    origin: process.env.COURSEBRIDGE_SUPABASE_URL ?? "",
    publishableKey: process.env.COURSEBRIDGE_SUPABASE_PUBLISHABLE_KEY ?? "",
    email: process.env.COURSEBRIDGE_STORAGE_EMAIL ?? "",
    password: process.env.COURSEBRIDGE_STORAGE_PASSWORD ?? "",
    userId: process.env.COURSEBRIDGE_STORAGE_USER_ID ?? "",
  };
  if (!active || active.config.origin !== config.origin || active.config.publishableKey !== config.publishableKey ||
      active.config.email !== config.email || active.config.password !== config.password || active.config.userId !== config.userId) {
    active = { config, session: createStorageSession(config) };
  }
  return active.session.token();
}
