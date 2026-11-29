import { setupLectureRealtime } from "../helpers/lecture-realtime-sandbox.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

const migration = name => readFile(new URL("../../supabase/migrations/" + name, import.meta.url), "utf8");
const HASH = "a".repeat(64);
const URL_A = "https://meet.google.com/abc-mnop-xyz";

test("Meet receipts are idempotent and summaries stay private until the instructor publishes", async t => {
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
  await pg.exec(await migration("20261124100000_lecture_recordings.sql"));

  const instructor = randomUUID(), student = randomUUID(), outsider = randomUUID();
  const scope = randomUUID(), lecture = randomUUID(), legacyLecture = randomUUID();
  const courses = new Map();
  await pg.query("insert into public.lecture_scopes values($1,'Isolated summary classroom')", [scope]);
  for (const [id, role] of [[instructor, "instructor"], [student, "student"], [outsider, null]]) {
    const course = randomUUID(), account = randomUUID();
    courses.set(id, course);
    await pg.query("insert into auth.users(id,email) values($1,$2)", [id, id + "@example.invalid"]);
    await pg.query("insert into public.connected_accounts(id,user_id,provider,provider_user_id) values($1,$2,'google_classroom',$3::text)", [account, id, id]);
    await pg.query("insert into public.courses(id,user_id,connected_account_id,provider,external_course_id,name,code) values($1,$2,$3,'google_classroom','gt','Graph Theory','GT101')", [course, id, account]);
    if (role) await pg.query("insert into public.lecture_memberships(scope_id,user_id,course_id,role,granted_by) values($1,$2,$3,$4,$5)", [scope, id, course, role, instructor]);
  }
  const manage = (id, action) => pg.query(
    "select public.kyu_lecture_manage($1,$2,$3,$4,'Spanning trees',now(),now()+interval '1 hour','https://meet.google.com/abc-defg-hij')",
    [instructor, courses.get(instructor), id, action]);
  await manage(lecture, "publish");
  await manage(legacyLecture, "publish");
  const finished = async lectureId => {
    const id = randomUUID();
    await pg.query("insert into public.lecture_recordings(id,lecture_id,status,capture_source,capture_deadline,ended_at) values($1,$2,'completed','microphone',now(),now())", [id, lectureId]);
    await pg.query("insert into public.lecture_segments(lecture_id,recording_id,sequence,offset_ms,duration_ms,content,model,source) values($1,$2,(select coalesce(max(sequence),0)+1 from public.lecture_segments where lecture_id=$1),0,20000,'A spanning tree connects every vertex.','openai/whisper-large-v3-turbo','microphone')", [lectureId, id]);
    return id;
  };
  const legacyRecording = await finished(legacyLecture);
  await pg.query("insert into public.lecture_summaries(lecture_id,recording_id,claim_id,generated_at,content,citations,model) values($1,$2,$3,now(),'Legacy summary [1]',array[1],'gemini')", [legacyLecture, legacyRecording, randomUUID()]);

  await pg.exec(await migration("20261129160000_lecture_meet_and_summary_control.sql"));

  async function as(name, actor = "") {
    await pg.exec("reset role");
    await pg.query("select set_config('request.jwt.claim.sub',$1,false), set_config('realtime.topic',$2,false)", [actor, "kyu-lecture:" + lecture]);
    if (name) await pg.exec("set role " + name);
  }
  const visible = async (actor, recordingId) => {
    await as("authenticated", actor);
    return (await pg.query("select content, published_at from public.lecture_summaries where recording_id=$1", [recordingId])).rows;
  };

  await t.test("a summary students could already read stays readable after the migration", async () => {
    const rows = await visible(student, legacyRecording);
    assert.equal(rows.length, 1);
    assert.ok(rows[0].published_at, "legacy summaries are backfilled as published");
  });

  await as("service_role");
  const recording = await finished(lecture);
  await t.test("only the managing instructor can reserve a summary, which closes the earlier any-member path", async () => {
    await as("service_role");
    await assert.rejects(pg.query("insert into public.lecture_summaries(lecture_id,recording_id,claim_id) values($1,$2,$3)", [lecture, recording, randomUUID()]),
      error => error.code === "L0404", "the earlier application never set requested_by");
    await assert.rejects(pg.query("insert into public.lecture_summaries(lecture_id,recording_id,claim_id,requested_by) values($1,$2,$3,$4)", [lecture, recording, randomUUID(), student]),
      error => error.code === "L0404");
    const claim = randomUUID();
    await pg.query("insert into public.lecture_summaries(lecture_id,recording_id,claim_id,requested_by) values($1,$2,$3,$4)", [lecture, recording, claim, instructor]);
    await assert.rejects(pg.query("insert into public.lecture_summaries(lecture_id,recording_id,claim_id,requested_by) values($1,$2,$3,$4)", [lecture, recording, randomUUID(), instructor]),
      error => error.code === "23505", "one reservation per recording");
    await assert.rejects(pg.query("update public.lecture_summaries set published_at=now() where recording_id=$1", [recording]),
      error => error.code === "23514", "an unfinished claim cannot be published");
    await pg.query("update public.lecture_summaries set content='Draft [1]',citations=array[1],model='deepseek/deepseek-v4.1-flash',generated_at=now(),coverage='full' where claim_id=$1", [claim]);
  });

  await t.test("a generated draft is visible to its instructor only, including through direct queries", async () => {
    assert.equal((await visible(instructor, recording)).length, 1);
    assert.equal((await visible(student, recording)).length, 0);
    assert.equal((await visible(outsider, recording)).length, 0);
    await as("authenticated", student);
    await assert.rejects(pg.query("update public.lecture_summaries set published_at=now() where recording_id=$1", [recording]),
      error => error.code === "42501", "students cannot publish");
    await assert.rejects(pg.query("select requested_by from public.lecture_summaries"), error => error.code === "42501");
  });

  await t.test("publishing shows the summary to members, unpublishing hides it again, and each sends a payload-free signal", async () => {
    await as("");
    await pg.query("delete from realtime.messages");
    await as("service_role");
    await pg.query("update public.lecture_summaries set published_at=now(), published_by=$2 where recording_id=$1", [recording, instructor]);
    assert.equal((await visible(student, recording)).length, 1);
    assert.equal((await visible(outsider, recording)).length, 0);
    await as("service_role");
    await pg.query("update public.lecture_summaries set published_at=null, published_by=null where recording_id=$1", [recording]);
    assert.equal((await visible(student, recording)).length, 0);
    await as("");
    const signals = (await pg.query("select topic, payload from realtime.messages")).rows;
    assert.deepEqual(signals, [{ topic: "kyu-lecture:" + lecture, payload: {} }, { topic: "kyu-lecture:" + lecture, payload: {} }]);
  });

  await t.test("study sharing can be revoked by the instructor", async () => {
    await as("service_role");
    await manage(lecture, "share");
    assert.equal((await pg.query("select ai_shared from public.lecture_sessions where id=$1", [lecture])).rows[0].ai_shared, true);
    await manage(lecture, "unshare");
    assert.equal((await pg.query("select ai_shared from public.lecture_sessions where id=$1", [lecture])).rows[0].ai_shared, false);
    await assert.rejects(pg.query("select public.kyu_lecture_manage($1,$2,$3,'unshare')", [student, courses.get(student), lecture]),
      error => error.code === "L0404", "students cannot change sharing");
  });

  await t.test("a Meet request is created at most once and converges on one published lecture", async () => {
    await as("service_role");
    const request = randomUUID();
    const call = (action, extra = {}) => pg.query("select public.kyu_lecture_meet_request($1,$2,$3,$4,$5,$6,$7,$8) as r",
      [action, extra.owner ?? instructor, extra.course ?? courses.get(instructor), extra.request ?? request, extra.hash ?? HASH, extra.sub ?? "google-sub", extra.space ?? null, extra.url ?? null])
      .then(result => result.rows[0].r);
    assert.deepEqual(await call("reserve"), { status: "reserved" });
    assert.deepEqual(await call("reserve"), { status: "pending" }, "a double click does not start a second create");
    assert.deepEqual(await call("reserve", { hash: "b".repeat(64) }), { status: "conflict" }, "a changed draft is not a retry");
    assert.deepEqual(await call("reserve", { sub: "other-google-account" }), { status: "conflict" }, "a different Google identity cannot resume");
    assert.deepEqual(await call("reserve", { owner: student, course: courses.get(student) }), { status: "denied" });
    await assert.rejects(call("record", { space: "spaces/x", url: "https://evil.example/abc-mnop-xyz" }), error => error.code === "22023");
    assert.deepEqual(await call("record", { space: "spaces/jQCFfuBOdN5z", url: URL_A }), { status: "created", meetUrl: URL_A });
    assert.deepEqual(await call("reserve"), { status: "created", meetUrl: URL_A }, "a retry after a failed publish reuses the confirmed link");
    assert.deepEqual(await call("publish"), { status: "published", lectureId: request, meetUrl: URL_A });
    assert.deepEqual(await call("reserve"), { status: "published", lectureId: request, meetUrl: URL_A });

    const lost = randomUUID();
    assert.deepEqual(await call("reserve", { request: lost }), { status: "reserved" });
    await as("");
    await pg.query("update kyu_private.lecture_meet_requests set updated_at = now() - interval '2 minutes' where request_id=$1", [lost]);
    await as("service_role");
    assert.deepEqual(await call("reserve", { request: lost }), { status: "uncertain" }, "a create that never reported back is not repeated");
    const failed = randomUUID();
    await call("reserve", { request: failed });
    assert.deepEqual(await call("reject", { request: failed }), { status: "retryable" });
    assert.deepEqual(await call("reserve", { request: failed }), { status: "reserved" }, "a definite provider failure may be retried");
  });

  await t.test("clients cannot reach Meet receipts directly", async () => {
    await as("authenticated", instructor);
    await assert.rejects(pg.query("select * from kyu_private.lecture_meet_requests"), error => error.code === "42501");
    await assert.rejects(pg.query("select public.kyu_lecture_meet_request('reserve',$1,$2,$3,$4,'sub')", [instructor, courses.get(instructor), randomUUID(), HASH]),
      error => error.code === "42501");
  });

  await t.test("a recorded lecture can be renamed, but its schedule and link stay and it cannot be cancelled", async () => {
    await as("");
    await pg.exec(await migration("20261130100000_lecture_rename_after_recording.sql"));
    await as("service_role");
    const before = (await pg.query("select starts_at, ends_at, meet_url from public.lecture_sessions where id=$1", [legacyLecture])).rows[0];
    await pg.query("select public.kyu_lecture_manage($1,$2,$3,'rename','Spanning trees, corrected')", [instructor, courses.get(instructor), legacyLecture]);
    const after = (await pg.query("select title, starts_at, ends_at, meet_url from public.lecture_sessions where id=$1", [legacyLecture])).rows[0];
    assert.equal(after.title, "Spanning trees, corrected");
    assert.deepEqual({ starts_at: after.starts_at, ends_at: after.ends_at, meet_url: after.meet_url }, before, "rename never moves the schedule or link");
    for (const action of ["edit", "cancel"]) {
      await assert.rejects(manage(legacyLecture, action), error => error.code === "L0409", action + " stays locked once recorded");
    }
    await assert.rejects(pg.query("select public.kyu_lecture_manage($1,$2,$3,'rename','Hijacked')", [student, courses.get(student), legacyLecture]),
      error => error.code === "L0404", "students cannot rename");
    await assert.rejects(pg.query("select public.kyu_lecture_manage($1,$2,$3,'rename','   ')", [instructor, courses.get(instructor), legacyLecture]),
      error => error.code === "23514", "a blank title is refused by the table check");
  });
});
