import "server-only";
import { googleConfig, googleSubmissionsEnabled } from "./config";
import { GoogleCredentialStorage } from "./storage";
import {
  authorizationRequest,
  GoogleConnectionError,
  GoogleOAuth,
  hasClassroomReadScopes,
  hasStudentReadScopes,
  hashState,
  object,
  parseStoredTokens,
  seal,
  unseal,
  type GoogleTokens,
} from "./oauth";
import { CLASSROOM_ENROLL_SCOPE, CLASSROOM_ROSTER_READ_SCOPE, CLASSROOM_TEACHER_WORK_WRITE_SCOPE, GOOGLE_AUTH_MODES, MEET_SPACE_CREATE_SCOPE, mergeGrantedScopes, type GoogleAuthMode } from "./scopes";
import { isUuid } from "@/features/personal-tasks/contract";
import { parseLectureSchedule, type LectureScheduleInput } from "@/features/lectures/domain";
import { STUDENT_WRITE_SCOPES } from "@/features/submissions/google-pilot";

import { classroomJoinCode } from "./enrollment-provider";

type EnrollmentContinuation = { joinCode: string; courseId: string; returnTo: "connect" | "settings" | "courses" };
/** A validated Add lecture draft that resumes publishing once Meet access is granted. It lives only in the sealed, one-time OAuth flow. */
export type MeetContinuation = { courseId: string; requestId: string; draft: LectureScheduleInput };
type Continuation = { enrollment?: EnrollmentContinuation; meet?: MeetContinuation };

function parseMeetContinuation(value: unknown): MeetContinuation {
  const pending = object(value);
  const draft = isObject(pending.draft) ? parseLectureSchedule(pending.draft) : null;
  if (!isUuid(pending.courseId) || !isUuid(pending.requestId) || !draft) throw new GoogleConnectionError("INVALID_INPUT");
  return { courseId: pending.courseId, requestId: pending.requestId, draft: draft.input };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeMode(value: unknown): GoogleAuthMode {
  return typeof value === "string" && (GOOGLE_AUTH_MODES as readonly string[]).includes(value)
    ? value as GoogleAuthMode
    : "read";
}

/** Long enough for a short request to finish before the token expires. */
const FRESH_TOKEN_MS = 45_000;

/**
 * The saved access token if it is still fresh, otherwise null. It never refreshes, locks or expires the connection,
 * so it can run alongside a sync. A normal sync refreshes the token.
 */
export async function readCurrentGrant(
  deps: {
    read: (userId: string) => Promise<Record<string, unknown> | null>;
    decrypt: (userId: string, purpose: string, ciphertext: unknown) => unknown;
  },
  userId: string,
  nowMs = Date.now(),
) {
  const current = await deps.read(userId);
  if (!current || typeof current.sub !== "string" || typeof current.account_id !== "string" || current.status === "expired" || !current.ciphertext) return null;
  const tokens = parseStoredTokens(deps.decrypt(userId, current.sub, current.ciphertext));
  return tokens.expiresAt > nowMs + FRESH_TOKEN_MS
    ? { accessToken: tokens.accessToken, scopes: tokens.scopes, accountId: current.account_id }
    : null;
}

export function googleConnection() {
  const config = googleConfig();
  const storage = new GoogleCredentialStorage(config);
  const oauth = new GoogleOAuth(config);
  const context = (userId: string, purpose: string) => `kyu:google:${userId}:${config.clientId}:${purpose}`;
  const encrypt = (userId: string, purpose: string, data: unknown) => seal(JSON.stringify(data), config.key, context(userId, purpose));
  const decrypt = (userId: string, purpose: string, ciphertext: unknown): unknown => {
    if (typeof ciphertext !== "string") throw new GoogleConnectionError("UNAVAILABLE");
    try {
      return JSON.parse(unseal(ciphertext, config.key, context(userId, purpose)));
    } catch {
      throw new GoogleConnectionError("UNAVAILABLE");
    }
  };

  function readExistingTokens(userId: string, current: Record<string, unknown> | null): GoogleTokens | null {
    if (!current || typeof current.sub !== "string" || current.ciphertext === null || current.ciphertext === undefined) {
      return null;
    }
    try {
      return parseStoredTokens(decrypt(userId, current.sub, current.ciphertext));
    } catch {
      return null;
    }
  }

  return {
    config,
    async begin(userId: string, mode: GoogleAuthMode = "read", continuation: EnrollmentContinuation | Continuation = {}) {
      const { enrollment, meet } = "joinCode" in continuation ? { enrollment: continuation, meet: undefined } : continuation;
      if ((mode === "enroll") !== Boolean(enrollment)) throw new GoogleConnectionError("INVALID_INPUT");
      if ((mode === "meet") !== Boolean(meet)) throw new GoogleConnectionError("INVALID_INPUT");
      if (mode === "submission" && !googleSubmissionsEnabled()) throw new GoogleConnectionError("UNAVAILABLE");
      const current = await storage.command(userId, { action: "read" }).catch(() => null);
      const existing = readExistingTokens(userId, current);
      // Meet and class-list access are added to the professor's existing Google connection, never used to switch accounts.
      if ((mode === "meet" || mode === "roster") && !existing) throw new GoogleConnectionError("RECONNECT_REQUIRED");
      const request = authorizationRequest(config, mode, { loginHint: existing?.loginHint, existingScopes: existing?.scopes });
      const result = await storage.command(userId, { action: "begin", args: {
        state_hash: hashState(request.state),
        ciphertext: encrypt(userId, "flow", {
          verifier: request.verifier,
          purpose: mode === "submission" ? "submission" : "read",
          mode,
          existingScopes: existing?.scopes ?? [],
          enrollment,
          meet: meet ? parseMeetContinuation(meet) : undefined,
        }),
      } });
      if (!result) throw new GoogleConnectionError("UNAVAILABLE");
      return { state: request.state, url: request.url };
    },
    async callback(userId: string, state: string, code: string) {
      const flow = await storage.command(userId, { action: "consume", args: { state_hash: hashState(state) } });
      if (!flow || typeof flow.flow_id !== "string") throw new GoogleConnectionError("INVALID_INPUT");
      const secret = object(decrypt(userId, "flow", flow.ciphertext));
      if (typeof secret.verifier !== "string") throw new GoogleConnectionError("UNAVAILABLE");
      const mode = secret.purpose === "submission" ? "submission" : normalizeMode(secret.mode);
      let enrollment: EnrollmentContinuation | undefined;
      if (mode === "enroll") {
        const pending = object(secret.enrollment);
        const joinCode = classroomJoinCode(pending.joinCode);
        if (!joinCode || typeof pending.courseId !== "string" ||
          (pending.returnTo !== "connect" && pending.returnTo !== "settings" && pending.returnTo !== "courses")) {
          throw new GoogleConnectionError("INVALID_INPUT");
        }
        enrollment = { joinCode, courseId: pending.courseId, returnTo: pending.returnTo };
      }
      const meet = mode === "meet" ? parseMeetContinuation(secret.meet) : undefined;
      if ((mode === "meet" || mode === "roster") && flow.expected_sub === null) throw new GoogleConnectionError("WRONG_ACCOUNT");
      const current = flow.expected_sub !== null
        ? await storage.command(userId, { action: "read" }).catch(() => null)
        : null;
      const existing = readExistingTokens(userId, current);
      const existingScopes = existing?.scopes ?? (
        Array.isArray(secret.existingScopes)
          ? secret.existingScopes.filter((s): s is string => typeof s === "string")
          : []
      );
      const isIncrementalReconnect = flow.expected_sub !== null && mode !== "read";
      const grant = await oauth.exchange(
        { code, verifier: secret.verifier },
        isIncrementalReconnect
          ? { allowPartialScopes: true, previousRefreshToken: existing?.refreshToken }
          : undefined,
      );
      if (flow.expected_sub !== null && flow.expected_sub !== grant.identity.sub) throw new GoogleConnectionError("WRONG_ACCOUNT");
      const mergedScopes = isIncrementalReconnect
        ? mergeGrantedScopes(existingScopes, grant.tokens.scopes)
        : grant.tokens.scopes;
      if (!hasClassroomReadScopes(mergedScopes)) throw new GoogleConnectionError("RECONNECT_REQUIRED");
      if (mode === "submission" && !STUDENT_WRITE_SCOPES.every(scope => mergedScopes.includes(scope))) {
        throw new GoogleConnectionError("RECONNECT_REQUIRED");
      }
      if (mode === "enroll" && (!grant.tokens.scopes.includes(CLASSROOM_ENROLL_SCOPE) || !hasStudentReadScopes(mergedScopes))) {
        throw new GoogleConnectionError("RECONNECT_REQUIRED");
      }
      if (mode === "assignments" && !mergedScopes.includes(CLASSROOM_TEACHER_WORK_WRITE_SCOPE)) {
        throw new GoogleConnectionError("RECONNECT_REQUIRED");
      }
      // Granted scopes come from Google's token response, not from what Kyu asked for.
      if (mode === "meet" && !grant.tokens.scopes.includes(MEET_SPACE_CREATE_SCOPE)) {
        throw new GoogleConnectionError("RECONNECT_REQUIRED");
      }
      if (mode === "roster" && !grant.tokens.scopes.includes(CLASSROOM_ROSTER_READ_SCOPE)) {
        throw new GoogleConnectionError("RECONNECT_REQUIRED");
      }
      const loginHint = grant.identity.email ?? existing?.loginHint;
      const tokensToSave: GoogleTokens = {
        ...grant.tokens,
        scopes: mergedScopes,
        ...(loginHint ? { loginHint } : {}),
      };
      const result = await storage.command(userId, { action: "save", args: {
        flow_id: flow.flow_id, sub: grant.identity.sub, display_name: grant.identity.displayName,
        scopes: mergedScopes, ciphertext: encrypt(userId, grant.identity.sub, tokensToSave),
      } });
      if (!result || typeof result.account_id !== "string") throw new GoogleConnectionError("INVALID_INPUT");
      return {
        accountId: result.account_id,
        status: "read_only",
        scopes: mergedScopes,
        syncedAt: null,
        canSubmit: false,
        purpose: mode === "submission" ? "submission" : "read",
        mode,
        enrollment,
        meet,
      };
    },
    currentGrant: (userId: string) => readCurrentGrant({ read: (id) => storage.command(id, { action: "read" }), decrypt }, userId),
    async accessGrant(userId: string) {
      const current = await storage.command(userId, { action: "read" });
      if (!current || typeof current.sub !== "string" || typeof current.account_id !== "string" || typeof current.version !== "string" || current.status === "expired") throw new GoogleConnectionError("RECONNECT_REQUIRED");
      const tokens = parseStoredTokens(decrypt(userId, current.sub, current.ciphertext));
      if (tokens.expiresAt > Date.now() + 120_000) return { accessToken: tokens.accessToken, scopes: tokens.scopes, sub: current.sub, accountId: current.account_id, version: current.version };
      if (current.refresh_locked === true) throw new GoogleConnectionError("UNAVAILABLE");
      const lease = await storage.command(userId, { action: "refresh_claim", args: { version: current.version } });
      if (!lease || typeof lease.version !== "string") throw new GoogleConnectionError("UNAVAILABLE");
      let refreshed;
      try {
        refreshed = await oauth.refresh(tokens);
      } catch (error) {
        if (error instanceof GoogleConnectionError && error.code === "RECONNECT_REQUIRED") {
          await storage.command(userId, { action: "expire", args: { version: lease.version } });
        } else {
          await storage.command(userId, { action: "refresh_release", args: { version: lease.version } });
        }
        throw error;
      }
      const tokensToSave: GoogleTokens = {
        ...refreshed,
        ...(tokens.loginHint ? { loginHint: tokens.loginHint } : {}),
      };
      const updated = await storage.command(userId, { action: "refresh", args: {
        version: lease.version, scopes: refreshed.scopes, ciphertext: encrypt(userId, current.sub, tokensToSave),
      } });
      if (!updated) throw new GoogleConnectionError("RECONNECT_REQUIRED");
      const latest = await storage.command(userId, { action: "read" });
      if (!latest || latest.account_id !== current.account_id || latest.sub !== current.sub || typeof latest.version !== "string" || latest.status === "expired") throw new GoogleConnectionError("RECONNECT_REQUIRED");
      const saved = parseStoredTokens(decrypt(userId, current.sub, latest.ciphertext));
      return { accessToken: saved.accessToken, scopes: saved.scopes, sub: current.sub, accountId: current.account_id, version: latest.version };
    },
    async disconnect(userId: string) {
      const current = await storage.command(userId, { action: "disconnect_begin" });
      if (!current) return { disconnected: true, revocation: "no_stored_grant" };
      if (typeof current.version !== "string") throw new GoogleConnectionError("UNAVAILABLE");
      let revocation: "revoked" | "already_invalid" | "no_stored_grant" = "no_stored_grant";
      if (current.ciphertext !== null) {
        if (typeof current.sub !== "string") throw new GoogleConnectionError("UNAVAILABLE");
        const tokens = parseStoredTokens(decrypt(userId, current.sub, current.ciphertext));
        revocation = (await oauth.revoke(tokens.refreshToken)).status;
      }
      const result = await storage.command(userId, { action: "disconnect_finish", args: { version: current.version } });
      if (!result) throw new GoogleConnectionError("UNAVAILABLE");
      return { disconnected: true, revocation };
    },
  };
}
