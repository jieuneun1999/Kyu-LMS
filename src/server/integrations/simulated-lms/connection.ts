import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { hashState, seal, unseal } from "@/server/integrations/google-classroom/oauth";
import { kyuRpc, SimulatedLmsError, simulatedLmsConfig } from "./config";
import { CourseBridgeClient, revokeRequest, tokenRequest } from "./client";

/** Required for every connection. Grants made before class joining existed have exactly these. */
export const SIMULATED_SCOPES = ["coursework.read", "materials.read", "submissions.write"] as const;
export const SIMULATED_ENROLLMENT_SCOPE = "enrollments.write";
const REQUESTED_SCOPES = [...SIMULATED_SCOPES, SIMULATED_ENROLLMENT_SCOPE];
export type ConnectScreen = "sign_in" | "create_account";

type Tokens = { accessToken: string; refreshToken: string; expiresAt: number; scopes: string[] };

function parseTokens(value: unknown): Tokens {
  const t = value as Partial<Tokens> | null;
  if (!t || typeof t.accessToken !== "string" || typeof t.refreshToken !== "string" || typeof t.expiresAt !== "number" ||
    !Array.isArray(t.scopes)) throw new SimulatedLmsError("UNAVAILABLE");
  return t as Tokens;
}

/** OAuth-lite (authorization code + PKCE S256) against CourseBridge; tokens are sealed before they reach the database. */
export function simulatedLmsConnection() {
  const config = simulatedLmsConfig();
  const context = (userId: string, purpose: string) => `kyu:simulated-lms:${userId}:${config.clientId}:${purpose}`;
  const encrypt = (userId: string, purpose: string, data: unknown) => seal(JSON.stringify(data), config.key, context(userId, purpose));
  const decrypt = (userId: string, purpose: string, ciphertext: unknown): unknown => {
    if (typeof ciphertext !== "string") throw new SimulatedLmsError("UNAVAILABLE");
    try { return JSON.parse(unseal(ciphertext, config.key, context(userId, purpose))); } catch { throw new SimulatedLmsError("UNAVAILABLE"); }
  };
  const storage = (userId: string, action: string, args: Record<string, unknown> = {}, signal?: AbortSignal) =>
    kyuRpc(config, "kyu_simulated_lms_connection", { p_action: action, p_user_id: userId, p_args: args }, signal);

  async function read(userId: string, signal?: AbortSignal) {
    const current = await storage(userId, "read", {}, signal);
    if (!current || typeof current.student_id !== "string" || typeof current.account_id !== "string" ||
      typeof current.version !== "string" || current.status !== "connected") throw new SimulatedLmsError("RECONNECT_REQUIRED");
    return { ciphertext: current.ciphertext, student_id: current.student_id, account_id: current.account_id, version: current.version };
  }

  return {
    config,
    async begin(userId: string, screen: ConnectScreen = "sign_in") {
      const state = randomBytes(32).toString("base64url");
      const verifier = randomBytes(32).toString("base64url");
      const flow = await storage(userId, "begin", { state_hash: hashState(state), ciphertext: encrypt(userId, "flow", { verifier }) });
      if (!flow) throw new SimulatedLmsError("UNAVAILABLE");
      const url = new URL("/oauth/authorize", config.baseUrl);
      url.search = new URLSearchParams({
        response_type: "code", client_id: config.clientId, redirect_uri: config.redirectUri, scope: REQUESTED_SCOPES.join(" "), state,
        code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256",
        ...(screen === "create_account" ? { prompt: "create" } : {}),
      }).toString();
      return { state, url: url.href };
    },
    async callback(userId: string, state: string, code: string) {
      const flow = await storage(userId, "consume", { state_hash: hashState(state) });
      if (!flow || typeof flow.flow_id !== "string") throw new SimulatedLmsError("AUTHORIZATION_EXPIRED");
      const secret = decrypt(userId, "flow", flow.ciphertext) as { verifier?: unknown };
      if (typeof secret?.verifier !== "string") throw new SimulatedLmsError("UNAVAILABLE");
      const tokens = await tokenRequest(config.baseUrl, {
        grant_type: "authorization_code", code, code_verifier: secret.verifier, client_id: config.clientId, redirect_uri: config.redirectUri,
      });
      if (!SIMULATED_SCOPES.every((s) => tokens.scopes.includes(s))) throw new SimulatedLmsError("RECONNECT_REQUIRED");
      const me = await new CourseBridgeClient(config.baseUrl, tokens.accessToken).me();
      if (typeof flow.expected_student === "string" && flow.expected_student !== me.id) {
        await revokeRequest(config.baseUrl, config.clientId, tokens.refreshToken);
        throw new SimulatedLmsError("WRONG_ACCOUNT");
      }
      const saved = await storage(userId, "save", {
        flow_id: flow.flow_id, student_id: me.id, display_name: me.displayName, scopes: tokens.scopes,
        ciphertext: encrypt(userId, me.id, tokens),
      });
      if (!saved || typeof saved.account_id !== "string") {
        await revokeRequest(config.baseUrl, config.clientId, tokens.refreshToken);
        throw new SimulatedLmsError("WRONG_ACCOUNT");
      }
      return { accountId: saved.account_id, displayName: me.displayName, scopes: tokens.scopes };
    },
    /** Returns a usable access token, rotating the refresh token when the access token is near expiry. */
    async accessGrant(userId: string, signal?: AbortSignal) {
      const current = await read(userId, signal);
      const tokens = parseTokens(decrypt(userId, current.student_id, current.ciphertext));
      const grant = { studentId: current.student_id, accountId: current.account_id, version: current.version };
      if (tokens.expiresAt > Date.now() + 120_000) return { ...grant, accessToken: tokens.accessToken, scopes: tokens.scopes };
      signal?.throwIfAborted();
      let refreshed: Tokens;
      try {
        refreshed = await tokenRequest(config.baseUrl, { grant_type: "refresh_token", refresh_token: tokens.refreshToken, client_id: config.clientId });
      } catch (error) {
        if (error instanceof SimulatedLmsError && error.code === "RECONNECT_REQUIRED") await storage(userId, "expire", { version: current.version });
        throw error;
      }
      const updated = await storage(userId, "refresh", { version: current.version, ciphertext: encrypt(userId, current.student_id, refreshed) });
      if (!updated || typeof updated.version !== "string") throw new SimulatedLmsError("RECONNECT_REQUIRED");
      return { ...grant, version: updated.version, accessToken: refreshed.accessToken, scopes: refreshed.scopes };
    },
    async disconnect(userId: string) {
      // The database clears the credential first and hands back the sealed tokens once, so they can be revoked upstream.
      const result = await storage(userId, "disconnect");
      if (!result || typeof result.ciphertext !== "string" || typeof result.student_id !== "string") {
        return { disconnected: true, revocation: "no_stored_grant" as const };
      }
      const tokens = parseTokens(decrypt(userId, result.student_id, result.ciphertext));
      return { disconnected: true, revocation: await revokeRequest(config.baseUrl, config.clientId, tokens.refreshToken) };
    },
  };
}
