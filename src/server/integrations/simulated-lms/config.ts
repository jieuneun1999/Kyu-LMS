import "server-only";
import { AcademicError } from "@/server/integrations/google-classroom/request";

type Code = "INVALID_INPUT" | "UNAVAILABLE" | "RECONNECT_REQUIRED" | "WRONG_ACCOUNT" | "PROVIDER_REJECTED" | "VERIFICATION_FAILED"
  | "AUTHORIZATION_EXPIRED" | "PERMISSION_REQUIRED";

const MESSAGES: Record<Code, string> = {
  INVALID_INPUT: "The simulated LMS authorization could not be validated. Start the connection again.",
  UNAVAILABLE: "The Simulated Microsoft Teams is unavailable. Saved records have been retained.",
  RECONNECT_REQUIRED: "The simulated LMS authorization expired. Reconnect the Simulated Microsoft Teams.",
  WRONG_ACCOUNT: "Use the simulated LMS student already linked to this Kyu account. Disconnect before changing accounts.",
  PROVIDER_REJECTED: "The simulated LMS rejected the request.",
  VERIFICATION_FAILED: "Kyu could not independently confirm the simulated submission. Check the simulated LMS before retrying.",
  AUTHORIZATION_EXPIRED: "The connection request expired. Select Connect Simulated Microsoft Teams again. Your Simulated Microsoft Teams account is kept.",
  PERMISSION_REQUIRED: "Allow Kyu to join classes for you in Simulated Microsoft Teams first.",
};
const STATUS: Record<Code, number> = {
  INVALID_INPUT: 400, UNAVAILABLE: 503, RECONNECT_REQUIRED: 409, WRONG_ACCOUNT: 409, PROVIDER_REJECTED: 422, VERIFICATION_FAILED: 502,
  AUTHORIZATION_EXPIRED: 409, PERMISSION_REQUIRED: 403,
};

/** Extends AcademicError so the shared academicRequest wrapper returns it unchanged. */
export class SimulatedLmsError extends AcademicError {
  constructor(code: Code, message?: string, status?: number) {
    super(code, message ?? MESSAGES[code], status ?? STATUS[code]);
  }
}

export const SIMULATED_STATE_COOKIE = "kyu_simulated_lms_state";
export const SIMULATED_RETURN_COOKIE = "kyu_simulated_lms_return";

/** One line per onboarding step so the connect funnel can be followed in the server log. Never includes identities. */
export function logConnectEvent(step: "start" | "callback" | "join", fields: Record<string, string | number | boolean>) {
  console.info(JSON.stringify({ event: "coursebridge_connect", step, at: new Date().toISOString(), ...fields }));
}

const isLocal = (u: URL) => u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname);

export function simulatedLmsAvailable() {
  try { simulatedLmsConfig(); return true; } catch { return false; }
}

export function simulatedLmsConfig() {
  const { SIMULATED_LMS_ENABLED: enabled, SIMULATED_LMS_BASE_URL: base, SIMULATED_LMS_CLIENT_ID: clientId,
    SIMULATED_LMS_TOKEN_KEY: encodedKey, NEXT_PUBLIC_SITE_URL: origin, SUPABASE_SECRET_KEY: serviceKey,
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl } = process.env;
  if (enabled !== "true" || !base || !clientId || !/^[A-Za-z0-9._-]{3,64}$/.test(clientId) || !encodedKey ||
    !/^[A-Za-z0-9+/]{43}=$/.test(encodedKey) || !origin || !serviceKey || !supabaseUrl) throw new SimulatedLmsError("UNAVAILABLE");
  const baseUrl = new URL(base);
  const site = new URL(origin);
  if (baseUrl.username || baseUrl.password || baseUrl.pathname !== "/" || baseUrl.search ||
    !(baseUrl.protocol === "https:" || isLocal(baseUrl)) ||
    site.origin !== origin || !(site.protocol === "https:" || isLocal(site))) throw new SimulatedLmsError("UNAVAILABLE");
  const indexOrigin = process.env.SIMULATED_LMS_INDEX_ORIGIN || baseUrl.origin;
  if (!URL.canParse(indexOrigin)) throw new SimulatedLmsError("UNAVAILABLE");
  const indexUrl = new URL(indexOrigin);
  if (indexUrl.origin !== indexOrigin || !(indexUrl.protocol === "https:" || isLocal(indexUrl))) throw new SimulatedLmsError("UNAVAILABLE");
  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32) throw new SimulatedLmsError("UNAVAILABLE");
  return {
    baseUrl: baseUrl.origin, indexOrigin, clientId, key, origin, serviceKey, supabaseUrl,
    redirectUri: `${origin}/api/connections/simulated-lms/callback`,
  };
}

export type SimulatedLmsConfig = ReturnType<typeof simulatedLmsConfig>;

/** Service-role RPC to the Kyu database. A null result means the database refused the transition. */
export async function kyuRpc(config: SimulatedLmsConfig, fn: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<Record<string, unknown> | null> {
  let response: Response;
  try {
    response = await fetch(new URL(`/rest/v1/rpc/${fn}`, config.supabaseUrl), {
      method: "POST",
      headers: { apikey: config.serviceKey, "Content-Type": "application/json",
        ...(config.serviceKey.startsWith("eyJ") ? { Authorization: `Bearer ${config.serviceKey}` } : {}) },
      body: JSON.stringify(body), cache: "no-store", redirect: "error",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
    });
  } catch {
    throw new SimulatedLmsError("UNAVAILABLE", "Kyu storage is unavailable. Saved records have been retained.");
  }
  if (!response.ok) throw new SimulatedLmsError("UNAVAILABLE", "Kyu storage is unavailable. Saved records have been retained.");
  const value: unknown = await response.json().catch(() => undefined);
  if (value === null) return null;
  if (typeof value !== "object" || value === undefined || Array.isArray(value)) throw new SimulatedLmsError("UNAVAILABLE");
  return value as Record<string, unknown>;
}
