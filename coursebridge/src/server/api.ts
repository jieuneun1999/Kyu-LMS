import "server-only";
import { NextResponse } from "next/server.js";
import { PROVIDER, faultsEnabled, type Scope } from "./config.ts";
import { asService, one } from "./db.ts";
import { sha256 } from "./crypto.ts";
import { currentPerson, type Person } from "./auth.ts";

export type ErrorCode =
  | "INVALID_TOKEN" | "INSUFFICIENT_SCOPE" | "NOT_ENROLLED" | "NOT_FOUND" | "NOT_PUBLISHED"
  | "ALREADY_TURNED_IN" | "ALREADY_RETURNED" | "UNSUPPORTED_TYPE" | "FILE_TOO_LARGE"
  | "IDEMPOTENCY_CONFLICT" | "VERSION_CONFLICT" | "CODE_TAKEN" | "VALIDATION_FAILED" | "RATE_LIMITED" | "UNAVAILABLE";

const STATUS: Record<ErrorCode, number> = {
  INVALID_TOKEN: 401, INSUFFICIENT_SCOPE: 403, NOT_ENROLLED: 403, NOT_FOUND: 404, NOT_PUBLISHED: 404,
  ALREADY_TURNED_IN: 409, ALREADY_RETURNED: 409, UNSUPPORTED_TYPE: 415, FILE_TOO_LARGE: 413,
  IDEMPOTENCY_CONFLICT: 422, VERSION_CONFLICT: 409, CODE_TAKEN: 409, VALIDATION_FAILED: 400, RATE_LIMITED: 429, UNAVAILABLE: 503,
};

export class ApiError extends Error {
  code: ErrorCode;
  fields?: Record<string, string>;
  status: number;
  constructor(code: ErrorCode, message: string, fields?: Record<string, string>, status = STATUS[code]) {
    super(message);
    this.code = code;
    this.fields = fields;
    this.status = status;
  }
}

const NO_STORE = { "Cache-Control": "no-store" };

export function ok(body: object, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** Student API bodies always carry the simulation identity. */
export function okProvider(body: object, status = 200): NextResponse {
  return ok({ provider: PROVIDER, ...body }, status);
}

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message, ...(err.fields ? { fields: err.fields } : {}) } },
      { status: err.status, headers: NO_STORE },
    );
  }
  // Driver/provider errors may contain credentials, request headers or connection URLs.
  console.error("[coursebridge] request failed (UNAVAILABLE)");
  return NextResponse.json({ error: { code: "UNAVAILABLE", message: "Simulated Microsoft Teams could not complete the request." } }, { status: 503, headers: NO_STORE });
}

export type TokenContext = { studentId: string; scopes: Set<string>; clientId: string };

async function injectFault(req: Request): Promise<void> {
  if (!faultsEnabled()) return;
  const fault = req.headers.get("x-cb-fault");
  if (fault === "timeout") {
    await new Promise((r) => setTimeout(r, 15_000));
    throw new ApiError("UNAVAILABLE", "Injected timeout.");
  }
  if (fault === "500") throw new ApiError("UNAVAILABLE", "Injected provider failure.", undefined, 500);
}

export async function resolveToken(req: Request, scope: Scope): Promise<TokenContext> {
  await injectFault(req);
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9_-]{20,200})$/.exec(header);
  if (!match) throw new ApiError("INVALID_TOKEN", "A bearer token is required.");
  const row = await asService((tx) =>
    one<{ student_id: string; scope: string; client_id: string }>(
      tx,
      `select t.student_id, t.scope, t.client_id from cb_access_tokens t join cb_people p on p.id = t.student_id
        where t.token_hash = $1 and t.kind = 'access' and t.revoked_at is null and t.expires_at > now() and p.role = 'student'`,
      [sha256(match[1])],
    ),
  );
  if (!row) throw new ApiError("INVALID_TOKEN", "The token is missing, expired or revoked.");
  const scopes = new Set(row.scope.split(" "));
  if (!scopes.has(scope)) throw new ApiError("INSUFFICIENT_SCOPE", `This request needs the ${scope} scope.`);
  return { studentId: row.student_id, scopes, clientId: row.client_id };
}

export function studentRoute<P>(scope: Scope, handler: (req: Request, ctx: TokenContext, params: P) => Promise<Response>) {
  return async (req: Request, { params }: { params: Promise<P> }) => {
    try {
      return await handler(req, await resolveToken(req, scope), await params);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** The dev server rewrites req.url to its own hostname, so compare the browser Origin with the Host it actually used. */
export function sameHost(origin: string, req: Request) {
  try { return new URL(origin).host === (req.headers.get("host") ?? new URL(req.url).host); } catch { return false; }
}

/** Same-origin cookie-session routes used by the Simulated Microsoft Teams UI. Rejects cross-site writes. */
export function sessionRoute<P>(role: Person["role"], handler: (req: Request, person: Person, params: P) => Promise<Response>) {
  return async (req: Request, { params }: { params: Promise<P> }) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") {
        const site = req.headers.get("sec-fetch-site");
        const origin = req.headers.get("origin");
        if ((site && site !== "same-origin" && site !== "none") || (origin && !sameHost(origin, req))) {
          throw new ApiError("VALIDATION_FAILED", "Cross-site request rejected.", undefined, 403);
        }
      }
      const person = await currentPerson();
      if (!person) throw new ApiError("INVALID_TOKEN", "Sign in to Simulated Microsoft Teams.");
      if (person.role !== role) throw new ApiError("NOT_FOUND", "Not found.");
      return await handler(req, person, await params);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function uuidParam(value: string | null | undefined): string {
  if (!value || !UUID.test(value)) throw new ApiError("NOT_FOUND", "Not found.");
  return value.toLowerCase();
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {}
  throw new ApiError("VALIDATION_FAILED", "Send a JSON object.");
}
