import "server-only";
import { asService, one } from "./db.ts";
import { pkceChallenge, randomToken, safeEqual, sha256 } from "./crypto.ts";
import { SCOPES } from "./config.ts";

const CODE_TTL_S = 60;
const ACCESS_TTL_S = 60 * 60;
const REFRESH_TTL_S = 30 * 24 * 60 * 60;

export type AuthorizeRequest = {
  clientId: string; clientName: string; redirectUri: string; scope: string; state: string; codeChallenge: string;
};

export type OAuthFailure = { error: string; description: string; redirect: boolean };

/** Validates an authorize request. Errors before the redirect URI is trusted are shown, never redirected. */
export async function validateAuthorize(q: URLSearchParams): Promise<AuthorizeRequest | OAuthFailure> {
  const clientId = q.get("client_id") ?? "";
  const redirectUri = q.get("redirect_uri") ?? "";
  const client = await asService((tx) =>
    one<{ name: string; redirect_uris: string[] }>(tx, "select name, redirect_uris from cb_api_clients where client_id = $1", [clientId]),
  );
  if (!client) return { error: "invalid_client", description: "Unknown application.", redirect: false };
  if (!client.redirect_uris.includes(redirectUri)) return { error: "invalid_request", description: "The redirect address is not registered.", redirect: false };
  const state = q.get("state") ?? "";
  if (q.get("response_type") !== "code") return { error: "unsupported_response_type", description: "Only the code flow is supported.", redirect: true };
  if (state.length < 32 || state.length > 256) return { error: "invalid_request", description: "A state value is required.", redirect: true };
  if (q.get("code_challenge_method") !== "S256") return { error: "invalid_request", description: "PKCE S256 is required.", redirect: true };
  const codeChallenge = q.get("code_challenge") ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(codeChallenge)) return { error: "invalid_request", description: "Invalid code challenge.", redirect: true };
  const scopes = (q.get("scope") ?? "").split(" ").filter(Boolean);
  if (scopes.length === 0 || scopes.some((s) => !(SCOPES as readonly string[]).includes(s))) {
    return { error: "invalid_scope", description: "Unsupported scope.", redirect: true };
  }
  return { clientId, clientName: client.name, redirectUri, scope: [...new Set(scopes)].join(" "), state, codeChallenge };
}

export function redirectWith(redirectUri: string, params: Record<string, string>): string {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString();
}

export async function issueCode(req: AuthorizeRequest, studentId: string): Promise<string> {
  const code = randomToken();
  await asService((tx) =>
    tx.query(
      `insert into cb_oauth_codes (code_hash, client_id, student_id, redirect_uri, code_challenge, scope, expires_at)
       values ($1, $2, $3, $4, $5, $6, now() + make_interval(secs => $7))`,
      [sha256(code), req.clientId, studentId, req.redirectUri, req.codeChallenge, req.scope, CODE_TTL_S],
    ),
  );
  return code;
}

type TokenSet = { access_token: string; refresh_token: string; token_type: "Bearer"; expires_in: number; scope: string };
export type TokenError = { error: "invalid_request" | "invalid_grant" | "invalid_client" | "unsupported_grant_type"; error_description: string };

async function mint(clientId: string, studentId: string, scope: string): Promise<TokenSet> {
  const access = randomToken();
  const refresh = randomToken();
  await asService(async (tx) => {
    await tx.query(
      "insert into cb_access_tokens (token_hash, kind, client_id, student_id, scope, expires_at) values ($1, 'access', $2, $3, $4, now() + make_interval(secs => $5))",
      [sha256(access), clientId, studentId, scope, ACCESS_TTL_S],
    );
    await tx.query(
      "insert into cb_access_tokens (token_hash, kind, client_id, student_id, scope, expires_at) values ($1, 'refresh', $2, $3, $4, now() + make_interval(secs => $5))",
      [sha256(refresh), clientId, studentId, scope, REFRESH_TTL_S],
    );
  });
  return { access_token: access, refresh_token: refresh, token_type: "Bearer", expires_in: ACCESS_TTL_S, scope };
}

export async function exchangeToken(form: URLSearchParams): Promise<TokenSet | TokenError> {
  const grant = form.get("grant_type");
  const clientId = form.get("client_id") ?? "";
  if (!(await asService((tx) => one(tx, "select 1 from cb_api_clients where client_id = $1", [clientId])))) {
    return { error: "invalid_client", error_description: "Unknown client." };
  }
  if (grant === "authorization_code") {
    const code = form.get("code") ?? "";
    const verifier = form.get("code_verifier") ?? "";
    if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return { error: "invalid_request", error_description: "Invalid code_verifier." };
    const row = await asService((tx) =>
      one<{ client_id: string; student_id: string; redirect_uri: string; code_challenge: string; scope: string; expired: boolean; used_at: string | null }>(
        tx,
        // Mark used atomically; a replayed code finds used_at already set.
        `update cb_oauth_codes set used_at = coalesce(used_at, now()) where code_hash = $1
         returning client_id, student_id, redirect_uri, code_challenge, scope, expires_at < now() as expired,
                   (select used_at from cb_oauth_codes c where c.code_hash = $1) as used_at`,
        [sha256(code)],
      ),
    );
    if (!row || row.used_at !== null || row.expired) return { error: "invalid_grant", error_description: "The code is invalid, expired or already used." };
    if (row.client_id !== clientId || row.redirect_uri !== (form.get("redirect_uri") ?? "")) {
      return { error: "invalid_grant", error_description: "The code was issued to a different client or redirect." };
    }
    if (!safeEqual(pkceChallenge(verifier), row.code_challenge)) return { error: "invalid_grant", error_description: "PKCE verification failed." };
    return mint(clientId, row.student_id, row.scope);
  }
  if (grant === "refresh_token") {
    const refresh = form.get("refresh_token") ?? "";
    const row = await asService((tx) =>
      one<{ student_id: string; scope: string }>(
        tx,
        `update cb_access_tokens set revoked_at = now() where token_hash = $1 and kind = 'refresh' and client_id = $2
            and revoked_at is null and expires_at > now() returning student_id, scope`,
        [sha256(refresh), clientId],
      ),
    );
    if (!row) return { error: "invalid_grant", error_description: "The refresh token is invalid, expired or revoked." };
    return mint(clientId, row.student_id, row.scope);
  }
  return { error: "unsupported_grant_type", error_description: "Use authorization_code or refresh_token." };
}

/** Revokes the token and every other live token of the same student for the same client. */
export async function revoke(form: URLSearchParams): Promise<void> {
  const token = form.get("token") ?? "";
  const clientId = form.get("client_id") ?? "";
  await asService(async (tx) => {
    const row = await one<{ student_id: string }>(tx, "select student_id from cb_access_tokens where token_hash = $1 and client_id = $2", [sha256(token), clientId]);
    if (row) {
      await tx.query("update cb_access_tokens set revoked_at = now() where student_id = $1 and client_id = $2 and revoked_at is null", [row.student_id, clientId]);
    }
  });
}
