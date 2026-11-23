import { setupLectureRealtime } from "../helpers/lecture-realtime-sandbox.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

const migration = name => readFile(new URL("../../supabase/migrations/" + name, import.meta.url), "utf8");

test("reusable lectures keep independent dated recordings with lecture-wide limits", async t => {
  const pg = new PGlite();
  t.after(() => pg.close());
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
  await pg.exec(await migration("20261107143000_m1_foundation.sql"));
  await pg.exec(await migration("20261118170000_stage3_lecture_companion.sql"));

  const instructor = randomUUID(), student = randomUUID(), outsider = randomUUID();
  const scope = randomUUID(), legacy = randomUUID(), lecture = randomUUID();
  const courses = new Map();
  await pg.query("insert into public.lecture_scopes values($1,'Isolated recordings classroom')", [scope]);
  for (const [id, role] of [[instructor, "instructor"], [student, "student"], [outsider, null]]) {
    const course = randomUUID(), account = randomUUID();
    courses.set(id, course);
    await pg.query("insert into auth.users(id,email) values($1,$2)", [id, id + "@example.invalid"]);
    await pg.query("insert into public.connected_accounts(id,user_id,provider,provider_user_id) values($1,$2,'google_classroom',$3::text)", [account, id, id]);
    await pg.query("insert into public.courses(id,user_id,connected_account_id,provider,external_course_id,name,code) values($1,$2,$3,'google_classroom','dm','Discrete Mathematics','DM101')", [course, id, account]);
    if (role) await pg.query("insert into public.lecture_memberships(scope_id,user_id,course_id,role,granted_by) values($1,$2,$3,$4,$5)", [scope, id, course, role, instructor]);
  }
  const manage = (id, action, source = null, token = null) => pg.query(
    "select public.kyu_lecture_manage($1,$2,$3,$4,'Logic and proofs',now(),now()+interval '1 hour','https://meet.google.com/abc-defg-hij',$5,60,$6)",
    [instructor, courses.get(instructor), id, action, source, token],
  );

  // Legacy history written by the previous single-capture model.
  const legacyPublisher = randomUUID(), legacyClip = randomUUID(), legacyBookmark = randomUUID();
  await manage(legacy, "publish");
  await manage(legacy, "start", "microphone", legacyPublisher);
  await pg.query("select public.kyu_lecture_clip($1,$2,$3,$4,1,18000,'openai/whisper-large-v3-turbo',900000,0.03)", [instructor, legacy, legacyPublisher, legacyClip]);
  await pg.query("select public.kyu_lecture_clip($1,$2,$3,$4,1,18000,'openai/whisper-large-v3-turbo',900000,0.03,'saved','Legacy speech.')", [instructor, legacy, legacyPublisher, legacyClip]);
  await manage(legacy, "end", null, legacyPublisher);
  await pg.query("insert into public.lecture_bookmarks(lecture_id,user_id,id,segment_sequence) values($1,$2,$3,1)", [legacy, student, legacyBookmark]);
  await pg.query("insert into public.lecture_summaries(lecture_id,claim_id,generated_at,content,citations,model) values($1,$2,now(),'Legacy summary',array[1],'gemini')", [legacy, randomUUID()]);
  await manage(lecture, "publish");

  await pg.exec(await migration("20261124100000_lecture_recordings.sql"));

  async function role(name, actor = "") {
    await pg.exec("reset role");
    await pg.query("select set_config('request.jwt.claim.sub',$1,false), set_config('realtime.topic',$2,false)", [actor, "kyu-lecture:" + lecture]);
    if (name) await pg.exec("set role " + name);
  }
  const recording = async (action, { id = null, source = "microphone", publisher = randomUUID(), budgetMs = 60000, lost = false, actor = instructor } = {}) =>
    (await pg.query("select public.kyu_lecture_recording($1,$2,$3,$4,$5,$6,$7,$8,$9) as result",
      [actor, courses.get(actor), lecture, action, id, source, publisher, budgetMs, lost])).rows[0].result;
  const clip = async (rec, publisher, key, duration, outcome = null, text = null, cost = null, budgetMs = 60000) =>
    (await pg.query("select public.kyu_lecture_clip($1,$2,$3,$4,$5,$6,'openai/whisper-large-v3-turbo',$7,0.03,$8,$9,null,$10) as result",
      [instructor, lecture, rec, publisher, key, duration, budgetMs, outcome, text, cost])).rows[0].result;
  const backdate = (rec, seconds) => pg.query(
    "update public.lecture_recordings set attempt_started_at = attempt_started_at - make_interval(secs => $2) where id = $1", [rec, seconds]);
  const row = async id => (await pg.query("select status, audio_lost, failed_clips, attempts from public.lecture_recordings where id=$1", [id])).rows[0];
  const transcript = async rec => (await pg.query("select sequence, offset_ms, content from public.lecture_segments where recording_id=$1 order by sequence", [rec])).rows;
  const denial = (code, fn) => assert.rejects(fn, error => error.code === code);

  await t.test("legacy captures migrate into one readable recording without losing bookmarks or summaries", async () => {
    await role("");
    const rows = (await pg.query("select id, status, legacy from public.lecture_recordings where lecture_id=$1", [legacy])).rows;
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].status, rows[0].legacy], ["completed", true]);
    assert.deepEqual(await transcript(rows[0].id), [{ sequence: 1, offset_ms: 0, content: "Legacy speech." }]);
    assert.equal((await pg.query("select recording_id from public.lecture_summaries where lecture_id=$1", [legacy])).rows[0].recording_id, rows[0].id);
    assert.equal((await pg.query("select count(*)::int as n from public.lecture_bookmarks where id=$1", [legacyBookmark])).rows[0].n, 1);
    assert.equal((await pg.query("select count(*)::int as n from public.lecture_recordings where lecture_id=$1", [lecture])).rows[0].n, 0);
  });

  let first, firstPublisher;
  await t.test("one lecture and Meet link holds two separate recordings and resume appends to the first", async () => {
    await role("service_role");
    firstPublisher = randomUUID();
    first = (await recording("start", { publisher: firstPublisher })).recording;
    assert.equal((await recording("start", { publisher: firstPublisher })).recording, first, "start replay is idempotent");
    await denial("L0409", () => recording("start"));
    await backdate(first, 30);
    const a = randomUUID();
    assert.deepEqual(await clip(first, firstPublisher, a, 18000), { status: "reserved", sequence: 1 });
    assert.deepEqual(await clip(first, firstPublisher, a, 18000, "saved", "First recording speech."), { status: "saved", sequence: 1 });
    assert.equal((await recording("end", { id: first, publisher: firstPublisher })).status, "completed");

    const secondPublisher = randomUUID();
    const second = (await recording("start", { publisher: secondPublisher })).recording;
    assert.notEqual(second, first);
    await backdate(second, 30);
    const b = randomUUID();
    await clip(second, secondPublisher, b, 10000);
    await clip(second, secondPublisher, b, 10000, "saved", "Second recording speech.");
    await recording("end", { id: second, publisher: secondPublisher });

    const resumePublisher = randomUUID();
    assert.equal((await recording("resume", { id: first, publisher: resumePublisher })).recording, first);
    await backdate(first, 30);
    const c = randomUUID();
    assert.deepEqual(await clip(first, resumePublisher, c, 12000), { status: "reserved", sequence: 3 });
    await clip(first, resumePublisher, c, 12000, "saved", "Resumed speech.");
    assert.equal((await clip(first, firstPublisher, randomUUID(), 1000)).status, "closed", "an earlier attempt identity cannot upload");
    await recording("end", { id: first, publisher: resumePublisher });

    assert.deepEqual(await transcript(first), [
      { sequence: 1, offset_ms: 0, content: "First recording speech." },
      { sequence: 3, offset_ms: 18000, content: "Resumed speech." },
    ]);
    assert.deepEqual(await transcript(second), [{ sequence: 2, offset_ms: 0, content: "Second recording speech." }]);
    assert.deepEqual(await row(first), { status: "completed", audio_lost: false, failed_clips: 0, attempts: 2 });
    const meet = (await pg.query("select meet_url from public.lecture_sessions where id=$1", [lecture])).rows[0].meet_url;
    assert.equal(meet, "https://meet.google.com/abc-defg-hij");
  });

  await t.test("time limits are cumulative across recordings and cannot be reset by a new recording", async () => {
    await role("service_role");
    const used = 18000 + 10000 + 12000;
    assert.equal((await recording("start", { budgetMs: used + 4000 })).status, "budget");
    const publisher = randomUUID();
    const rec = (await recording("start", { publisher, budgetMs: used + 9000 })).recording;
    const deadline = (await pg.query("select extract(epoch from capture_deadline - attempt_started_at) as s from public.lecture_recordings where id=$1", [rec])).rows[0].s;
    assert.ok(Math.abs(Number(deadline) - 9) < 0.5, "deadline only covers the remaining lecture time");
    await backdate(rec, 30);
    assert.equal((await clip(rec, publisher, randomUUID(), 10000, null, null, null, used + 9000)).status, "budget");
    assert.equal((await clip(rec, publisher, randomUUID(), 8000, null, null, null, used + 9000)).status, "reserved");
    await pg.query("update public.lecture_transcription_usage set status='empty' where recording_id=$1", [rec]);
    await recording("end", { id: rec, publisher });
    assert.equal((await row(rec)).status, "failed", "a recording with no saved speech is never completed");
  });

  await t.test("a final clip reserved before the deadline still saves after End and after the deadline", async () => {
    await role("service_role");
    const publisher = randomUUID();
    const rec = (await recording("start", { publisher, budgetMs: 900000 })).recording;
    await backdate(rec, 60);
    const key = randomUUID();
    assert.equal((await clip(rec, publisher, key, 6480, null, null, null, 900000)).status, "reserved");
    await pg.exec("reset role");
    await pg.query("update public.lecture_recordings set capture_deadline = clock_timestamp() - interval '1 second' where id=$1", [rec]);
    await role("service_role");
    assert.equal((await recording("end", { id: rec, publisher })).status, "processing", "End waits for the in-flight clip");
    assert.equal((await clip(rec, publisher, key, 6480, "saved", "Final words at the deadline.", 0.00001, 900000)).status, "saved");
    assert.equal((await row(rec)).status, "completed");
    assert.equal((await transcript(rec)).at(-1).content, "Final words at the deadline.");
  });

  await t.test("stale, oversized, duplicate and failed uploads never bypass limits or hide audio loss", async () => {
    await role("service_role");
    const publisher = randomUUID();
    const rec = (await recording("start", { publisher, budgetMs: 900000 })).recording;
    assert.equal((await clip(rec, publisher, randomUUID(), 18000, null, null, null, 900000)).status, "closed", "audio longer than elapsed capture time");
    await backdate(rec, 60);
    const key = randomUUID();
    assert.equal((await clip(rec, publisher, key, 12000, null, null, null, 900000)).status, "reserved");
    assert.equal((await clip(rec, publisher, key, 12000, null, null, null, 900000)).status, "pending", "a retried clip is not reserved twice");
    assert.equal((await clip(rec, publisher, randomUUID(), 12000, null, null, null, 900000)).status, "busy");
    assert.equal((await clip(rec, publisher, key, 12000, "failed", null, 0.00002, 900000)).status, "failed");
    assert.equal((await clip(rec, publisher, key, 12000, null, null, null, 900000)).status, "failed", "a failed clip is not sent to the provider again");
    const usage = (await pg.query("select provider_cost_usd from public.lecture_transcription_usage where clip_id=$1", [key])).rows[0];
    assert.equal(Number(usage.provider_cost_usd), 0.00002, "provider usage is retained for a failed clip");

    const late = randomUUID();
    assert.equal((await clip(rec, publisher, late, 5000, null, null, null, 900000)).status, "reserved");
    await pg.exec("reset role");
    await pg.query("update public.lecture_transcription_usage set reserved_at = reserved_at - interval '5 minutes' where clip_id=$1", [late]);
    await pg.query("update public.lecture_recordings set capture_deadline = clock_timestamp() - interval '20 seconds' where id=$1", [rec]);
    await role("service_role");
    assert.equal((await clip(rec, publisher, randomUUID(), 1000, null, null, null, 900000)).status, "closed", "uploads after the grace window are rejected");
    assert.equal((await clip(rec, publisher, late, 5000, "saved", "Too late.", 0.00001, 900000)).status, "failed", "settlement after the processing lease cannot publish text");
    await recording("end", { id: rec, publisher });
    assert.deepEqual(await row(rec), { status: "failed", audio_lost: true, failed_clips: 2, attempts: 1 });
    const cost = (await pg.query("select provider_cost_usd from public.lecture_transcription_usage where clip_id=$1", [late])).rows[0];
    assert.equal(Number(cost.provider_cost_usd), 0.00001);
  });

  await t.test("abandoned captures converge to an incomplete recording", async () => {
    await role("service_role");
    const publisher = randomUUID();
    const rec = (await recording("start", { publisher, budgetMs: 900000 })).recording;
    await backdate(rec, 60);
    const saved = randomUUID();
    await clip(rec, publisher, saved, 12000, null, null, null, 900000);
    await clip(rec, publisher, saved, 12000, "saved", "Saved before the tab closed.", null, 900000);
    await pg.exec("reset role");
    await pg.query("update public.lecture_recordings set capture_deadline = clock_timestamp() - interval '10 minutes' where id=$1", [rec]);
    await role("service_role");
    await pg.query("select public.kyu_lecture_sweep($1)", [lecture]);
    assert.deepEqual(await row(rec), { status: "incomplete", audio_lost: true, failed_clips: 0, attempts: 1 });
  });

  await t.test("students read authorized recordings only and cannot create or change them", async () => {
    await role("authenticated", student);
    const visible = (await pg.query("select id from public.lecture_recordings where lecture_id=$1", [lecture])).rows;
    assert.ok(visible.length >= 4);
    await denial("42501", () => pg.query("select publisher_token from public.lecture_recordings"));
    await denial("42501", () => pg.query("update public.lecture_recordings set status='completed'"));
    await denial("42501", () => pg.query("insert into public.lecture_recordings(lecture_id,status,capture_source,capture_deadline) values($1,'recording','microphone',now())", [lecture]));
    await denial("42501", () => pg.query("select public.kyu_lecture_recording($1,$2,$3,'start',null,'microphone',$4,60000,false)", [student, courses.get(student), lecture, randomUUID()]));
    await denial("42501", () => pg.query("select public.kyu_lecture_sweep($1)", [lecture]));
    await role("service_role");
    await denial("L0404", () => recording("start", { actor: student }));
    await role("authenticated", outsider);
    assert.equal((await pg.query("select id from public.lecture_recordings")).rows.length, 0);
    assert.equal((await pg.query("select * from public.lecture_segments")).rows.length, 0);
    assert.equal((await pg.query("select * from realtime.messages")).rows.length, 0);
    await role("authenticated", student);
    const notices = (await pg.query("select private, payload from realtime.messages")).rows;
    assert.ok(notices.length > 0 && notices.every(entry => entry.private && !Object.keys(entry.payload).length));
  });

  await t.test("bookmarks point at one segment and summaries stay with one recording", async () => {
    await role("authenticated", student);
    await pg.query("insert into public.lecture_bookmarks(lecture_id,id,segment_sequence) values($1,$2,3)", [lecture, randomUUID()]);
    const target = (await pg.query(`select s.recording_id from public.lecture_bookmarks b
      join public.lecture_segments s on s.lecture_id=b.lecture_id and s.sequence=b.segment_sequence where b.lecture_id=$1`, [lecture])).rows;
    assert.deepEqual(target, [{ recording_id: first }]);
    await role("service_role");
    const second = (await pg.query("select recording_id from public.lecture_segments where lecture_id=$1 and sequence=2", [lecture])).rows[0].recording_id;
    await pg.query("insert into public.lecture_summaries(lecture_id,recording_id,claim_id) values($1,$2,$3),($1,$4,$5)", [lecture, first, randomUUID(), second, randomUUID()]);
    await denial("23505", () => pg.query("insert into public.lecture_summaries(lecture_id,recording_id,claim_id) values($1,$2,$3)", [lecture, first, randomUUID()]));
    const unused = (await pg.query("select id from public.lecture_recordings where lecture_id=$1 and id <> all($2::uuid[]) limit 1", [lecture, [first, second]])).rows[0].id;
    await denial("23503", () => pg.query("insert into public.lecture_summaries(lecture_id,recording_id,claim_id) values($1,$2,$3)", [legacy, unused, randomUUID()]));
  });
});
