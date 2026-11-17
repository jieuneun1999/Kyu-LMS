import "server-only";
import { Pool, type QueryResultRow } from "pg";
import { readFileSync } from "node:fs";
import { CommitOutcomeUnknown, type Tx } from "./db.ts";
import { verifyDatabaseIdentity } from "./database-identity.ts";

const globalPools = globalThis as typeof globalThis & { courseBridgePool?: Pool };

function pool() {
  if (globalPools.courseBridgePool) return globalPools.courseBridgePool;
  const connectionString = process.env.COURSEBRIDGE_DATABASE_URL;
  if (!connectionString) throw new Error("CourseBridge database URL is missing");
  const url = new URL(connectionString);
  if (!["postgresql:", "postgres:"].includes(url.protocol) || url.search) {
    throw new Error("Use a PostgreSQL URL without query options for CourseBridge");
  }
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (!url.username || url.username.split(".")[0] === "postgres") throw new Error("CourseBridge requires a dedicated database login");
  const caFile = process.env.COURSEBRIDGE_DATABASE_CA_FILE;
  const ssl = loopback && process.env.NODE_ENV !== "production" ? false : {
    rejectUnauthorized: true,
    ...(caFile ? { ca: readFileSync(caFile, "utf8") } : {}),
  };
  const result = new Pool({ connectionString, ssl, max: 5, connectionTimeoutMillis: 8_000, statement_timeout: 12_000 });
  result.on("error", () => console.error("CourseBridge idle database connection failed"));
  globalPools.courseBridgePool = result;
  return result;
}

export async function postgresTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  let releaseError: Error | undefined;
  try {
    const tx: Tx = {
      async query<Row>(sql: string, params: unknown[] = []) {
        const response = await client.query<QueryResultRow>(sql, params);
        return { rows: response.rows as Row[] };
      },
    };
    try { await verifyDatabaseIdentity(tx); }
    catch { releaseError = new Error("CourseBridge database identity is not isolated"); throw releaseError; }
    await client.query("begin");
    await client.query("set local search_path = coursebridge, pg_catalog, pg_temp");
    await client.query("set local role cb_runtime");
    const result = await fn(tx);
    try { await client.query("commit"); }
    catch (error) {
      releaseError = new CommitOutcomeUnknown(error);
      throw releaseError;
    }
    return result;
  } catch (error) {
    if (!releaseError) {
      try { await client.query("rollback"); }
      catch { releaseError = new Error("CourseBridge database rollback failed"); }
    }
    throw error;
  } finally {
    client.release(releaseError);
  }
}
