import "server-only";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { dataDir } from "./config.ts";

export type Tx = Transaction;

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
  const { db, ready } = state();
  await ready;
  return db.transaction((tx) => asUserInTransaction(tx, uid, fn));
}

export async function asUserInTransaction<T>(tx: Tx, uid: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  await tx.query("set local role cb_app");
  await tx.query("select set_config('cb.uid', $1, true)", [uid]);
  const result = await fn(tx);
  await tx.query("reset role");
  return result;
}

/** Service connection for auth, OAuth and idempotency tables only. Never use it for user content reads. */
export async function asService<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const { db, ready } = state();
  await ready;
  return db.transaction(fn);
}

export async function one<T>(tx: Tx, sql: string, params: unknown[] = []): Promise<T | null> {
  const r = await tx.query<T>(sql, params);
  return r.rows[0] ?? null;
}

export async function many<T>(tx: Tx, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await tx.query<T>(sql, params)).rows;
}
