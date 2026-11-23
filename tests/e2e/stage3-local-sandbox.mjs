import { setupLectureRealtime } from "../helpers/lecture-realtime-sandbox.mjs";
import { createServer } from "node:http";
import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const port = 3474;
const secret = "stage3-loopback-service-fixture";
const accounts = ["instructor", "student-a", "student-b", "outsider"].map(role => ({
  role, id: randomUUID(), course: randomUUID(), email: role + "@kyu.example.invalid",
}));
const pg = new PGlite();
const scope = randomUUID();
const want = {
  profiles: ["user_id", "full_name", "timezone", "onboarding_completed"],
  courses: ["id", "user_id", "provider", "stale", "external_course_id"],
  lecture_memberships: ["scope_id", "user_id", "course_id", "role", "revoked_at"],
  lecture_sessions: ["id", "instructor_id", "scope_id", "title", "starts_at", "ends_at", "meet_url", "status", "ai_shared",
    "capture_started_at", "capture_deadline", "capture_ended_at", "capture_source", "incomplete", "publisher_token"],
  lecture_recordings: ["id", "lecture_id", "status", "capture_source", "created_at", "started_at", "attempt_started_at",
    "capture_deadline", "ended_at", "attempts", "audio_lost", "failed_clips", "legacy", "publisher_token"],
  lecture_segments: ["lecture_id", "recording_id", "sequence", "offset_ms", "duration_ms", "content", "model", "source"],
  lecture_transcription_usage: ["lecture_id", "recording_id", "duration_ms"],
  lecture_notes: ["lecture_id", "user_id", "body", "updated_at"],
  lecture_bookmarks: ["lecture_id", "user_id", "id", "note_text", "segment_sequence", "created_at"],
  lecture_summaries: ["lecture_id", "recording_id", "claim_id", "requested_at", "generated_at", "content", "citations", "model"],
};
const commands = {
  kyu_lecture_manage: ["p_actor","p_course","p_id","p_action","p_title","p_starts_at","p_ends_at","p_meet_url","p_source","p_session_seconds","p_publisher","p_incomplete"],
  kyu_lecture_recording: ["p_actor","p_course","p_lecture","p_action","p_recording","p_source","p_publisher","p_budget_ms","p_lost"],
  kyu_lecture_sweep: ["p_lecture"],
  kyu_lecture_clip: ["p_actor","p_lecture","p_recording","p_publisher","p_clip","p_duration_ms","p_model","p_budget_ms","p_budget_usd","p_outcome","p_text","p_seconds","p_cost","p_generation"],
};

await pg.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
  $$;
`);
await setupLectureRealtime(pg);
for (const name of ["20261107143000_m1_foundation.sql", "20261118170000_stage3_lecture_companion.sql", "20261124100000_lecture_recordings.sql"]) {
  await pg.exec(await readFile(new URL("../../supabase/migrations/" + name, import.meta.url), "utf8"));
}
await pg.exec(`
  alter table public.courses add column stale boolean not null default false;
  create table public.sandbox_study_usage(owner_id uuid not null, occurred_at timestamptz default now());
  grant select, insert, delete on public.sandbox_study_usage to service_role;
`);
await pg.query("insert into public.lecture_scopes values($1,'Networking Fundamentals')", [scope]);
for (const account of accounts) {
  const connection = randomUUID();
  await pg.query("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)", [
    account.id, account.email, JSON.stringify({ full_name: account.role }),
  ]);
  await pg.query("insert into public.connected_accounts(id,user_id,provider,provider_user_id) values($1,$2,'google_classroom',$3::text)", [connection,account.id,account.id]);
  await pg.query("insert into public.courses(id,user_id,connected_account_id,provider,external_course_id,name,code) values($1,$2,$3,'google_classroom','sandbox','Networking Fundamentals','NET101')", [account.course,account.id,connection]);
  if (account.role !== "outsider") await pg.query("insert into public.lecture_memberships(scope_id,user_id,course_id,role,granted_by) values($1,$2,$3,$4,$5)", [scope,account.id,account.course,account.role === "instructor" ? "instructor" : "student",accounts[0].id]);
}

const jwt = new Map();
const header = Buffer.from('{"typ":"JWT","alg":"HS256"}').toString("base64url");
function identity(account) {
  return { id: account.id, email: account.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: { full_name: account.role }, created_at: new Date().toISOString() };
}
function issue(account) {
  const expiry = Math.floor(Date.now() / 1000) + 12 * 3600;
  const payload = Buffer.from(JSON.stringify({ sub: account.id, exp: expiry, role: "authenticated" })).toString("base64url");
  const signature = createHmac("sha256", secret).update(header + "." + payload).digest("base64url");
  const token = header + "." + payload + "." + signature;
  jwt.set(token, account);
  return { access_token: token, refresh_token: randomUUID(), token_type: "bearer", expires_in: 12 * 3600, expires_at: expiry, user: identity(account) };
}

async function handleDb(req, url, actor, privileged, body) {
  await pg.exec("reset role");
  await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [actor?.id ?? ""]);
  await pg.exec(privileged ? "set role service_role" : "set role authenticated");
  const name = url.pathname.split("/").at(-1);
  if (name === "m3a_academic_snapshot" && actor) {
    return { tasks: [], providerItems: [], courses: [{ id:actor.course, name:"Networking Fundamentals", code:"NET101", provider:"google_classroom" }] };
  }
  if (name === "kyu_ai_knowledge" && privileged && req.method === "POST" &&
      body?.p_action === "rate" && accounts.some(account => account.id === body.p_owner)) {
    const { rows } = await pg.query(`
      insert into public.sandbox_study_usage(owner_id)
      select $1::uuid where (select count(*) from public.sandbox_study_usage
        where owner_id = $1::uuid and occurred_at > now() - interval '15 minutes') < 20
      returning owner_id`, [body.p_owner]);
    return { allowed: rows.length === 1 };
  }
  if (Object.hasOwn(commands, name) && privileged && req.method === "POST") {
    const keys = Object.keys(body);
    if (!keys.every(key => commands[name].includes(key))) throw Error("Unsupported RPC argument");
    return (await pg.query("select public." + name + "(" + keys.map((key,index) => key + " => $" + (index + 1)).join(",") + ") as result", Object.values(body))).rows[0].result;
  }
  const accepted = Object.hasOwn(want, name) && want[name];
  if (!accepted) throw Error("Endpoint outside Stage 3 loopback fixture");
  const check = key => {
    if (!accepted.includes(key)) throw Error("Unsupported fixture column");
    return key;
  };
  const fields = (url.searchParams.get("select") ?? "").split(",").filter(Boolean).map(check).join(",") || "1";
  const params = [];
  const put = value => "$" + params.push(value);
  const conditions = [...url.searchParams].flatMap(([key,value]) => {
    if (["select", "order", "limit"].includes(key)) return [];
    const [op, raw] = value.split(/\.(.*)/s,2);
    check(key);
    if (op === "is" && raw === "null") return [key + " is null"];
    if (op === "eq" || op === "gt" || op === "lt") return [key + { eq:" = ",gt:" > ",lt:" < " }[op] + put(raw)];
    if (op === "in" && /^\(.*\)$/.test(raw)) {
      const values = raw.slice(1, -1).split(",").map(value => value.replace(/^"|"$/g, ""));
      return [key + "::text = any(" + put(values) + "::text[])"];
    }
    throw Error("Unsupported fixture filter");
  });
  const where = conditions.length ? " where " + conditions.join(" and ") : "";
  let sql;
  if (req.method === "GET") {
    const [column, direction] = (url.searchParams.get("order") ?? "").split(".");
    const order = column ? " order by " + check(column) + (direction === "desc" ? " desc" : " asc") : "";
    const limit = Math.min(400, Math.max(1, Number(url.searchParams.get("limit")) || 400));
    sql = "select " + fields + " from public." + name + where + order + " limit " + limit;
  } else if (req.method === "POST") {
    const keys = Object.keys(body).map(check);
    const values = keys.map(key => put(body[key]));
    const upsert = name === "lecture_notes" ? " on conflict(lecture_id,user_id) do update set body=excluded.body, updated_at=excluded.updated_at" : "";
    sql = "insert into public." + name + "(" + keys.join(",") + ") values(" + values.join(",") + ")" + upsert + " returning " + fields;
  } else if (req.method === "DELETE") {
    if (!where) throw Error("Unscoped fixture delete");
    sql = "delete from public." + name + where + " returning " + fields;
  } else if (req.method === "PATCH") {
    if (!where) throw Error("Unscoped fixture update");
    const keys = Object.keys(body).map(check);
    sql = "update public." + name + " set " + keys.map(key => key + "=" + put(body[key])).join(",") + where + " returning " + fields;
  } else throw Error("Unsupported fixture method");
  const rows = (await pg.query(sql,params)).rows;
  return req.headers.accept?.includes("application/vnd.pgrst.object+json") ? rows[0] : rows;
}

let tail = Promise.resolve();
const server = createServer(async (req,res) => {
  const send = (status, body) => {
    res.writeHead(status,{ "Content-Type":"application/json", "Cache-Control":"no-store" });
    res.end(JSON.stringify(body));
  };
  try {
    const url = new URL(req.url,"http://127.0.0.1:" + port);
    const token = req.headers.authorization?.replace(/^Bearer /,"");
    const actor = jwt.get(token);
    const privileged = req.headers.apikey === secret;
    if (url.pathname === "/_sandbox") return send(200, { accounts: accounts.map(({role,id,course,email}) => ({role,id,course,email})) });
    const buffer = [];
    for await (const chunk of req) buffer.push(chunk);
    const body = buffer.length ? JSON.parse(Buffer.concat(buffer).toString("utf8")) : undefined;
    if (url.pathname === "/auth/v1/token") {
      const account = accounts.find(a => a.email === body?.email);
      return account && body.password === "Stage3SandboxOnly" ? send(200,issue(account)) : send(400,{ message:"Unknown sandbox account" });
    }
    if (url.pathname === "/auth/v1/user") return actor ? send(200,identity(actor)) : send(401,{ message:"Sign in to the sandbox" });
    if (url.pathname === "/auth/v1/logout") { jwt.delete(token); return send(204,undefined); }
    if (!url.pathname.startsWith("/rest/v1/") || (!actor && !privileged)) return send(401,{ message:"Sandbox authorization required" });
    const work = tail.then(() => handleDb(req,url,actor,privileged,body));
    tail = work.catch(() => {});
    return send(200, await work);
  } catch (error) {
    return send(400,{ code:error.code ?? "SANDBOX", message:error.message });
  }
});
server.listen(port,"127.0.0.1",() => process.stdout.write("Stage 3 isolated Auth/REST fixture on http://127.0.0.1:3474\n"));
