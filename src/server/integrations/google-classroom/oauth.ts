import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { STUDENT_WRITE_SCOPE, STUDENT_WRITE_SCOPES } from "@/features/submissions/google-pilot";
import { withPushScope } from "./push";
import {
  CLASSROOM_COURSES_READ_SCOPE,
  CLASSROOM_ENROLL_SCOPE,
  CLASSROOM_OPTIONAL_READ_SCOPES,
  CLASSROOM_PDF_SCOPES,
  CLASSROOM_ROSTER_READ_SCOPE,
  CLASSROOM_STUDENT_SUBMISSIONS_READ_SCOPE,
  CLASSROOM_STUDENT_WORK_READ_SCOPE,
  CLASSROOM_TEACHER_WORK_READ_SCOPE,
  CLASSROOM_TEACHER_WORK_WRITE_SCOPE,
  GOOGLE_IDENTITY_BASE_SCOPE,
  GOOGLE_IDENTITY_PROFILE_SCOPE,
  MEET_SPACE_CREATE_SCOPE,
  type GoogleAuthMode,
} from "./scopes";

const STUDENT_READ_SCOPE_GROUPS: readonly (readonly [string, ...string[]])[] = [
  [GOOGLE_IDENTITY_BASE_SCOPE],
  [CLASSROOM_COURSES_READ_SCOPE],
  [CLASSROOM_STUDENT_WORK_READ_SCOPE, CLASSROOM_STUDENT_SUBMISSIONS_READ_SCOPE, STUDENT_WRITE_SCOPE],
];

const TEACHER_READ_SCOPE_GROUPS: readonly (readonly [string, ...string[]])[] = [
  [GOOGLE_IDENTITY_BASE_SCOPE],
  [CLASSROOM_COURSES_READ_SCOPE],
  [CLASSROOM_TEACHER_WORK_READ_SCOPE, CLASSROOM_TEACHER_WORK_WRITE_SCOPE],
];

export const STUDENT_READ_SCOPES = STUDENT_READ_SCOPE_GROUPS.map(([requested]) => requested);
export const TEACHER_READ_SCOPES = TEACHER_READ_SCOPE_GROUPS.map(([requested]) => requested);

export function hasStudentReadScopes(scopes: readonly string[]) {
  return STUDENT_READ_SCOPE_GROUPS.every(group => group.some(scope => scopes.includes(scope)));
}

export function hasTeacherReadScopes(scopes: readonly string[]) {
  return TEACHER_READ_SCOPE_GROUPS.every(group => group.some(scope => scopes.includes(scope)));
}

export function hasClassroomReadScopes(scopes: readonly string[]) {
  return hasStudentReadScopes(scopes) || hasTeacherReadScopes(scopes);
}

export type OAuthConfig = { clientId: string; clientSecret: string; redirectUri: string };
export type GoogleTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scopes: string[];
  loginHint?: string;
};
export type GoogleIdentity = { sub: string; displayName: string; email?: string };
export type GoogleGrant = { identity: GoogleIdentity; tokens: GoogleTokens };

export class GoogleConnectionError extends Error {
  readonly code: "INVALID_INPUT" | "UNAVAILABLE" | "RECONNECT_REQUIRED" | "WRONG_ACCOUNT";

  constructor(code: GoogleConnectionError["code"]) {
    const messages = {
      INVALID_INPUT: "Google authorization could not be validated. Start the connection again.",
      UNAVAILABLE: "Google connection is unavailable. Try again after checking the pilot configuration.",
      RECONNECT_REQUIRED: "Google authorization expired or required permissions were not granted. Reconnect Google Classroom.",
      WRONG_ACCOUNT: "Use the Google account already linked to this Kyu account. Disconnect before changing accounts.",
    };
    super(messages[code]);
    this.code = code;
  }
}

export function hashState(state: string) {
  return createHash("sha256").update(state).digest("hex");
}

function scopesForAuthMode(mode: GoogleAuthMode, existingScopes: readonly string[]): string[] {
  switch (mode) {
    case "enroll":
      return [
        ...(hasStudentReadScopes(existingScopes) ? [GOOGLE_IDENTITY_BASE_SCOPE] : STUDENT_READ_SCOPES),
        ...(existingScopes.length ? [] : CLASSROOM_OPTIONAL_READ_SCOPES),
        CLASSROOM_ENROLL_SCOPE,
      ];
    case "submission":
      return [
        ...STUDENT_READ_SCOPES.slice(0, 2),
        ...STUDENT_WRITE_SCOPES,
        ...CLASSROOM_OPTIONAL_READ_SCOPES,
        GOOGLE_IDENTITY_PROFILE_SCOPE,
      ];
    case "teacher":
      return [
        GOOGLE_IDENTITY_BASE_SCOPE,
        CLASSROOM_COURSES_READ_SCOPE,
        CLASSROOM_TEACHER_WORK_READ_SCOPE,
        ...CLASSROOM_OPTIONAL_READ_SCOPES,
        GOOGLE_IDENTITY_PROFILE_SCOPE,
      ];
    case "assignments":
      return [
        GOOGLE_IDENTITY_BASE_SCOPE,
        CLASSROOM_COURSES_READ_SCOPE,
        CLASSROOM_TEACHER_WORK_WRITE_SCOPE,
        ...CLASSROOM_OPTIONAL_READ_SCOPES,
        GOOGLE_IDENTITY_PROFILE_SCOPE,
      ];
    case "optional":
      return [
        GOOGLE_IDENTITY_BASE_SCOPE,
        CLASSROOM_COURSES_READ_SCOPE,
        ...CLASSROOM_OPTIONAL_READ_SCOPES,
        GOOGLE_IDENTITY_PROFILE_SCOPE,
      ];
    case "meet":
      return [GOOGLE_IDENTITY_BASE_SCOPE, MEET_SPACE_CREATE_SCOPE];
    case "roster":
      return [GOOGLE_IDENTITY_BASE_SCOPE, CLASSROOM_ROSTER_READ_SCOPE];
    case "drive":
      return [
        GOOGLE_IDENTITY_BASE_SCOPE,
        ...CLASSROOM_PDF_SCOPES,
        GOOGLE_IDENTITY_PROFILE_SCOPE,
      ];
    case "read":
    default:
      return [
        ...STUDENT_READ_SCOPES,
        ...CLASSROOM_OPTIONAL_READ_SCOPES,
        GOOGLE_IDENTITY_PROFILE_SCOPE,
      ];
  }
}

export function authorizationRequest(
  config: OAuthConfig,
  mode: GoogleAuthMode = "read",
  options?: { loginHint?: string; existingScopes?: readonly string[] },
) {
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  const loginHint = typeof options?.loginHint === "string" && options.loginHint.trim()
    ? options.loginHint.trim()
    : undefined;
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: (mode === "meet" || mode === "roster" ? scopesForAuthMode(mode, []) : withPushScope(scopesForAuthMode(mode, options?.existingScopes ?? []))).join(" "),
    access_type: "offline",
    prompt: loginHint ? "consent" : "consent select_account",
    include_granted_scopes: "true",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  });
  if (loginHint) params.set("login_hint", loginHint);
  url.search = params.toString();
  return { state, verifier, url: url.href };
}

export function validateCallback(params: URLSearchParams, cookieState: string | undefined) {
  const state = params.get("state");
  if (!state || !cookieState || !/^[A-Za-z0-9_-]{43}$/.test(state) || !/^[A-Za-z0-9_-]{43}$/.test(cookieState) ||
    params.getAll("state").length !== 1 || state.length !== cookieState.length ||
    !timingSafeEqual(Buffer.from(state), Buffer.from(cookieState))) throw new GoogleConnectionError("INVALID_INPUT");
  if (params.has("error")) throw new GoogleConnectionError("RECONNECT_REQUIRED");
  const code = params.get("code");
  if (!code || params.getAll("code").length !== 1) throw new GoogleConnectionError("INVALID_INPUT");
  return code;
}

export function requireRequestOrigin(request: Request, origin: string) {
  const expected = new URL(origin);
  const actual = new URL(request.url);
  const host = request.headers.get("host") ?? actual.host;
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const effectiveProtocol =
    expected.protocol === "https:" && actual.protocol === "http:" && forwardedProto === "https"
      ? "https:"
      : actual.protocol;
  if (effectiveProtocol !== expected.protocol || host !== expected.host) {
    throw new GoogleConnectionError("INVALID_INPUT");
  }
}

export function requireSameOrigin(request: Request, origin: string) {
  requireRequestOrigin(request, origin);
  if (request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site") throw new GoogleConnectionError("INVALID_INPUT");
}

export function seal(plaintext: string, key: Buffer, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function unseal(value: string, key: Buffer, context: string) {
  try {
    const parts = value.split(".");
    if (parts.length !== 4 || parts[0] !== "v1") throw new Error();
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(parts[1], "base64url"));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(parts[2], "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(parts[3], "base64url")), decipher.final()]).toString("utf8");
  } catch {
    throw new GoogleConnectionError("UNAVAILABLE");
  }
}

export function object(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new GoogleConnectionError("UNAVAILABLE");
  return value as Record<string, unknown>;
}

function parseTokens(
  value: unknown,
  previous?: Pick<GoogleTokens, "refreshToken" | "scopes">,
  options?: { allowPartialScopes?: boolean },
): GoogleTokens {
  const data = object(value);
  const refreshToken = data.refresh_token ?? previous?.refreshToken;
  const scopes = typeof data.scope === "string" ? data.scope.split(/\s+/).filter(Boolean) : previous?.scopes;
  const validScopes = options?.allowPartialScopes
    ? Boolean(scopes && scopes.includes(GOOGLE_IDENTITY_BASE_SCOPE) && scopes.length > 0)
    : Boolean(scopes && hasClassroomReadScopes(scopes));
  if (typeof data.access_token !== "string" || !data.access_token ||
    typeof refreshToken !== "string" || !refreshToken ||
    typeof data.token_type !== "string" || data.token_type.toLowerCase() !== "bearer" ||
    typeof data.expires_in !== "number" || !Number.isFinite(data.expires_in) || data.expires_in <= 0 ||
    !scopes || !validScopes) throw new GoogleConnectionError("RECONNECT_REQUIRED");
  return { accessToken: data.access_token, refreshToken, scopes, expiresAt: Date.now() + data.expires_in * 1000 };
}

export function parseStoredTokens(value: unknown): GoogleTokens {
  const data = object(value);
  const scopes = data.scopes;
  if (typeof data.accessToken !== "string" || !data.accessToken || typeof data.refreshToken !== "string" || !data.refreshToken ||
    typeof data.expiresAt !== "number" || !Number.isFinite(data.expiresAt) ||
    !Array.isArray(scopes) || !scopes.every((s): s is string => typeof s === "string") ||
    !hasClassroomReadScopes(scopes)) throw new GoogleConnectionError("UNAVAILABLE");
  return {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    expiresAt: data.expiresAt,
    scopes,
    ...(typeof data.loginHint === "string" && data.loginHint ? { loginHint: data.loginHint } : {}),
  };
}

export class GoogleOAuth {
  private config: OAuthConfig;
  private transport: typeof fetch;

  constructor(config: OAuthConfig, transport: typeof fetch = fetch) {
    this.config = config;
    this.transport = transport;
  }

  private async request(url: string, options: RequestInit) {
    try {
      return await this.transport(url, { ...options, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000) });
    } catch {
      throw new GoogleConnectionError("UNAVAILABLE");
    }
  }

  private async tokenRequest(params: Record<string, string>) {
    const response = await this.request("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ ...params, client_id: this.config.clientId, client_secret: this.config.clientSecret }),
    });
    if (!response.ok) throw new GoogleConnectionError(response.status === 400 || response.status === 401 ? "RECONNECT_REQUIRED" : "UNAVAILABLE");
    try {
      return await response.json() as unknown;
    } catch {
      throw new GoogleConnectionError("UNAVAILABLE");
    }
  }

  async exchange(
    { code, verifier }: { code: string; verifier: string },
    options?: { allowPartialScopes?: boolean; previousRefreshToken?: string },
  ): Promise<GoogleGrant> {
    const tokens = parseTokens(
      await this.tokenRequest({
        grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: this.config.redirectUri,
      }),
      options?.previousRefreshToken ? { refreshToken: options.previousRefreshToken, scopes: [] } : undefined,
      { allowPartialScopes: options?.allowPartialScopes },
    );
    return { identity: await this.identity(tokens.accessToken), tokens };
  }

  async identity(accessToken: string): Promise<GoogleIdentity> {
    const response = await this.request("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) throw new GoogleConnectionError("RECONNECT_REQUIRED");
    let data: Record<string, unknown>;
    try {
      data = object(await response.json());
    } catch {
      throw new GoogleConnectionError("UNAVAILABLE");
    }
    if (typeof data.sub !== "string" || !data.sub || data.sub.length > 255) throw new GoogleConnectionError("UNAVAILABLE");
    return {
      sub: data.sub,
      displayName: typeof data.name === "string" ? data.name : "Google account",
      ...(typeof data.email === "string" && data.email ? { email: data.email } : {}),
    };
  }

  async refresh(previous: Pick<GoogleTokens, "refreshToken" | "scopes">) {
    return parseTokens(await this.tokenRequest({ grant_type: "refresh_token", refresh_token: previous.refreshToken }), previous);
  }

  async revoke(token: string) {
    const response = await this.request("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token }) });
    if (response.ok) return { status: "revoked" as const };
    if (response.status === 400) {
      try {
        const data = object(await response.json());
        if (data.error === "invalid_token") return { status: "already_invalid" as const };
      } catch {
        throw new GoogleConnectionError("UNAVAILABLE");
      }
    }
    throw new GoogleConnectionError("UNAVAILABLE");
  }
}
