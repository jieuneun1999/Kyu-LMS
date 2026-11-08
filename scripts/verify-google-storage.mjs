import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const modulePath = process.argv[2];
if (!modulePath) throw new Error("Pass the absolute path to an approved local @electric-sql/pglite/dist/index.js. No remote database is used.");
const { PGlite } = await import(pathToFileURL(modulePath).href);
const database = new PGlite();
try {
  await database.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub','')::uuid
    $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
  `);
  for (const file of [
    "supabase/migrations/20261107143000_m1_foundation.sql",
    "supabase/migrations/20261108110000_m3a_google_oauth.sql",
    "supabase/tests/m1_rls.sql",
    "supabase/tests/m3a_google_oauth.sql",
  ]) {
    const results = await database.exec(await readFile(new URL(`../${file}`, import.meta.url), "utf8"));
    const receipts = results.flatMap((result) => result.rows).filter((row) => typeof row.result === "string");
    console.log(JSON.stringify({ file, status: "PASS", receipts }));
  }
  console.log("Local PostgreSQL WASM with synthetic auth.uid only. This does not verify Supabase Auth, PostgREST, hosted grants, or multi-connection concurrency.");
} finally {
  await database.close();
}
