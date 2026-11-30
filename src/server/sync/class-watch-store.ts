import "server-only";
import { isUuid } from "@/features/personal-tasks/contract";
import type { WatchedAccount } from "./class-watch";

/** An open tab checks in every minute and its time is saved at most once a minute, so allow for one skipped save. */
const OPEN_WINDOW_MS = 150_000;
const MAX_USERS = 200;
const MAX_ENROLLMENTS = 1000;
const COURSE_ID = /^[0-9]{1,32}$/;

type Row = Record<string, unknown>;

function request(path: string, query: Record<string, string>, init: RequestInit = {}) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) throw new Error("CLASS_WATCH_CONFIG_MISSING");
  const url = new URL(`/rest/v1/${path}`, base);
  url.search = new URLSearchParams(query).toString();
  return fetch(url, {
    ...init,
    headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}), ...(init.headers ?? {}) },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
  });
}

async function rows(path: string, query: Record<string, string>): Promise<Row[]> {
  const response = await request(path, query).catch(() => null);
  const body: unknown = response?.ok ? await response.json().catch(() => null) : null;
  if (!Array.isArray(body)) throw new Error("CLASS_WATCH_LIST_UNAVAILABLE");
  return body as Row[];
}

/** Database access for the class watch. `only` limits it to the listed Classroom course IDs, for a trial. */
export function classWatchStore(options: { only?: readonly string[] } = {}) {
  const only = options.only?.length ? new Set(options.only) : null;
  return {
    /** Every Classroom class that someone with Kyu open is in, once per account. Failing or expired connections are left out. */
    async listWatched(nowMs: number): Promise<WatchedAccount[]> {
      const open = await rows("profiles", { last_seen_at: `gt.${new Date(nowMs - OPEN_WINDOW_MS).toISOString()}`, select: "user_id", limit: String(MAX_USERS) });
      const users = open.map((row) => row.user_id).filter(isUuid);
      if (!users.length) return [];
      const connected = await rows("connected_accounts", {
        user_id: `in.(${users.join(",")})`, provider: "eq.google_classroom", connection_status: "in.(connected,read_only)",
        consecutive_failures: "eq.0", next_sync_at: "not.is.null", select: "id,user_id,scopes",
      });
      const accounts = new Map(connected.flatMap((row) => isUuid(row.id) && isUuid(row.user_id)
        ? [[row.id, { userId: row.user_id, scopes: Array.isArray(row.scopes) ? row.scopes.filter((s): s is string => typeof s === "string") : [] }] as const]
        : []));
      if (!accounts.size) return [];
      const courses = await rows("courses", {
        connected_account_id: `in.(${[...accounts.keys()].join(",")})`, provider: "eq.google_classroom", stale: "is.false",
        or: "(course_state.is.null,course_state.eq.ACTIVE)",
        select: "external_course_id,connected_account_id,classroom_role", limit: String(MAX_ENROLLMENTS),
      });
      return courses.flatMap((row): WatchedAccount[] => {
        const account = isUuid(row.connected_account_id) ? accounts.get(row.connected_account_id) : undefined;
        if (!account || !isUuid(row.connected_account_id) || typeof row.external_course_id !== "string" || !COURSE_ID.test(row.external_course_id)) return [];
        if (only && !only.has(row.external_course_id)) return [];
        return [{ accountId: row.connected_account_id, userId: account.userId, courseId: row.external_course_id, teacher: row.classroom_role === "teacher", scopes: account.scopes }];
      });
    },

    /** Only moves a waiting sync earlier. Accounts that are already due, backing off, expired or synced since are left alone. */
    async markDue(accountIds: string[], beforeMs: number, nowMs: number) {
      const ids = accountIds.filter(isUuid);
      if (!ids.length) return;
      const now = new Date(nowMs).toISOString();
      const response = await request("connected_accounts", {
        id: `in.(${ids.join(",")})`, connection_status: "in.(connected,read_only)", consecutive_failures: "eq.0",
        next_sync_at: `gt.${now}`, or: `(last_attempt_at.is.null,last_attempt_at.lt.${new Date(beforeMs).toISOString()})`,
      }, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ next_sync_at: now }) });
      if (!response.ok) throw new Error("CLASS_WATCH_DUE_UNAVAILABLE");
    },
  };
}
