import "server-only";
import { PGlite } from "@electric-sql/pglite";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { backend, dataDir } from "./config.ts";

export type Tx = { query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> };

export class CommitOutcomeUnknown extends Error {
  constructor(cause: unknown) { super("CourseBridge could not confirm the database commit", { cause }); }
}

type DbState = { db: PGlite; ready: Promise<void> };
const globalKey = Symbol.for("coursebridge.db");
const store = globalThis as unknown as Record<symbol, DbState | undefined>;

function state(): DbState {
  const existing = store[globalKey];
  if (existing) return existing;
  mkdirSync(dataDir(), { recursive: true });
  const db = new PGlite(join(dataDir(), "pg"));
  const schema = readFileSync(join(process.cwd(), "src", "server", "schema.sql"), "utf8");
  const ready = db.exec(schema).then(() => undefined);
  const created = { db, ready };
  store[globalKey] = created;
  return created;
}

/** Runs fn as the non-superuser cb_app role with cb.uid set: row-level security applies to every query. */
export async function asUser<T>(uid: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return transaction((tx) => asUserInTransaction(tx, uid, fn));
}

export async function asUserInTransaction<T>(tx: Tx, uid: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  await tx.query("set local role cb_app");
  await tx.query("select set_config('cb.uid', $1, true)", [uid]);
  const result = await fn(tx);
  await tx.query("select set_config('cb.uid', '', true)");
  await tx.query(backend() === "supabase" ? "set local role cb_runtime" : "reset role");
  return result;
}

/** Service connection for auth, OAuth and idempotency tables only. Never use it for user content reads. */
export async function asService<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return transaction(fn);
}

async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (backend() === "supabase") {
    const { postgresTransaction } = await import("./postgres.ts");
    return postgresTransaction(fn);
  }
  const { db, ready } = state();
  await ready;
  return db.transaction(fn);
}

/** Hosted PostgreSQL can run concurrent transactions. PGlite already serializes them. */
export async function lockSubmissionWrite(tx: Tx, studentId: string, assignmentId: string, key?: string) {
  if (backend() !== "supabase") return;
  if (key) await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`receipt:${studentId}:${key}`]);
  await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`submission:${studentId}:${assignmentId}`]);
}

export async function one<T>(tx: Tx, sql: string, params: unknown[] = []): Promise<T | null> {
  const r = await tx.query<T>(sql, params);
  return r.rows[0] ?? null;
}

export async function many<T>(tx: Tx, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await tx.query<T>(sql, params)).rows;
}
