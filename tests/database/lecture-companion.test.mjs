import { setupLectureRealtime } from "../helpers/lecture-realtime-sandbox.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

test("Stage 3 lecture migration enforces membership, publisher metering, privacy and private notices", async t => {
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
  for (const migration of ["20261107143000_m1_foundation.sql", "20261118170000_stage3_lecture_companion.sql"]) {
    await pg.exec(await readFile(new URL("../../supabase/migrations/" + migration, import.meta.url), "utf8"));
  }
  const instructor = randomUUID(), studentA = randomUUID(), studentB = randomUUID(), outsider = randomUUID(), otherTeacher = randomUUID();
  const scope = randomUUID(), lecture = randomUUID(), publisher = randomUUID(), clip = randomUUID();
  const courses = new Map();
  await pg.query("insert into public.lecture_scopes values($1,'Isolated test classroom')", [scope]);
  for (const [id, role] of [[instructor,"instructor"], [studentA,"student"], [studentB,"student"], [outsider,null], [otherTeacher,"instructor"]]) {
    const course = randomUUID(), account = randomUUID();
    courses.set(id, course);
    await pg.query("insert into auth.users(id,email) values($1,$2)", [id,id+"@example.invalid"]);
    await pg.query("insert into public.connected_accounts(id,user_id,provider,provider_user_id) values($1,$2,'google_classroom',$3::text)", [account,id,id]);
    await pg.query("insert into public.courses(id,user_id,connected_account_id,provider,external_course_id,name,code) values($1,$2,$3,'google_classroom','net','Networking','NET101')", [course,id,account]);
    if (role) await pg.query("insert into public.lecture_memberships(scope_id,user_id,course_id,role,granted_by) values($1,$2,$3,$4,$5)", [scope,id,course,role,instructor]);
  }
  async function role(name, actor = "") {
    await pg.exec("reset role");
    await pg.query("select set_config('request.jwt.claim.sub',$1,false), set_config('realtime.topic',$2,false)", [actor,"kyu-lecture:"+lecture]);
    if (name) await pg.exec("set role " + name);
  }
  const manage = (actor, action, source = null, token = null) => pg.query(
    "select public.kyu_lecture_manage($1,$2,$3,$4,'Routing lab',now(),now()+interval '1 hour','https://meet.google.com/abc-defg-hij',$5,60,$6)",
    [actor,courses.get(actor),lecture,action,source,token],
  );
  const meter = async (actor, key, sequence, duration, outcome = null, transcript = null) =>
    (await pg.query("select public.kyu_lecture_clip($1,$2,$3,$4,$5,$6,'openai/whisper-large-v3-turbo',20000,0.03,$7,$8) as status",
      [actor,lecture,publisher,key,sequence,duration,outcome,transcript])).rows[0].status;
  const denial = (code, fn) => assert.rejects(fn, error => error.code === code);
  const sessionRows = () => pg.query("select id, title, meet_url from public.lecture_sessions");
  await t.test("publish requires a scoped instructor and a viewer cannot edit or obtain the publisher token", async () => {
    await role("service_role");
    await denial("L0404", () => manage(studentA,"publish"));
    await manage(instructor,"publish");
    await denial("L0404", () => manage(otherTeacher,"edit"));
    await role("authenticated",studentA);
    assert.equal((await sessionRows()).rows[0].id, lecture);
    await denial("42501", () => pg.query("select publisher_token from public.lecture_sessions"));
    await denial("42501", () => manage(studentA,"edit"));
    await denial("42501", () => pg.query("update public.lecture_memberships set role='instructor'"));
    await role("authenticated",studentB);
    assert.equal((await sessionRows()).rows[0].id, lecture);
    await role("authenticated",outsider);
    assert.equal((await sessionRows()).rows.length, 0);
    await role("anon");
    await denial("42501",sessionRows);
  });
  await t.test("one publisher reserves exactly once, ordered writes are persisted before private notices, and session budget stops more clips", async () => {
    await role("service_role");
    await manage(instructor,"start","microphone",publisher);
    await manage(instructor,"start","microphone",publisher);
    await denial("L0409", () => manage(instructor,"start","microphone",randomUUID()));
    await denial("L0404", () => meter(studentA,clip,1,15000));
    assert.equal(await meter(instructor,clip,1,15000),"reserved");
    assert.equal(await meter(instructor,clip,1,15000),"pending");
    assert.equal(await meter(instructor,randomUUID(),2,15000),"busy");
    assert.equal(await meter(instructor,clip,1,15000,"saved","Persisted speech."),"saved");
    assert.equal(await meter(instructor,clip,1,15000),"saved");
    assert.equal(await meter(instructor,randomUUID(),2,15000),"budget");
    await manage(instructor,"end",null,publisher);
    assert.equal(await meter(instructor,randomUUID(),2,1000),"closed");
    await role("authenticated",studentA);
    assert.deepEqual((await pg.query("select sequence, content from public.lecture_segments")).rows,[{sequence:1,content:"Persisted speech."}]);
    const notices = (await pg.query("select private, payload from realtime.messages")).rows;
    assert.ok(notices.length >= 3 && notices.every(row => row.private && !Object.keys(row.payload).length));
    await denial("42501", () => pg.query("insert into realtime.messages values ('broadcast','kyu-lecture:'||$1,true,'{}')",[lecture]));
    await role("authenticated",outsider);
    assert.equal((await pg.query("select content from public.lecture_segments")).rows.length,0);
    assert.equal((await pg.query("select * from realtime.messages")).rows.length,0);
  });
  await t.test("an upload dispatched before End can settle cost without publishing text", async () => {
    const another = randomUUID();
    const anotherPublisher = randomUUID();
    const clipId = randomUUID();
    await role("service_role");
    const course = courses.get(instructor);
    const manageAnother = (action, source, publisherToken) => pg.query(
      "select public.kyu_lecture_manage($1,$2,$3,$4,'Routing lab',now(),now()+interval '1 hour','https://meet.google.com/abc-defg-hij',$5,60,$6)",
      [instructor,course,another,action,source,publisherToken],
    );
    await manageAnother("publish",null,null);
    await manageAnother("start","upload",anotherPublisher);
    const meterAnother = (outcome, content, seconds, cost) => pg.query(
      "select public.kyu_lecture_clip($1,$2,$3,$4,1,1000,'openai/whisper-large-v3-turbo',20000,0.03,$5,$6,$7,$8) as status",
      [instructor,another,anotherPublisher,clipId,outcome,content,seconds,cost],
    );
    assert.equal((await meterAnother(null,null,null,null)).rows[0].status,"reserved");
    await manageAnother("end",null,anotherPublisher);
    assert.equal((await meterAnother("saved","Arrived after End.",1,0.00003)).rows[0].status,"failed");
    assert.equal((await pg.query("select provider_cost_usd from public.lecture_transcription_usage where lecture_id=$1",[another])).rows[0].provider_cost_usd,"0.00003");
    assert.equal((await pg.query("select count(*) as total from public.lecture_segments where lecture_id=$1",[another])).rows[0].total,0);
  });
  await t.test("private notes and bookmarks stay with the student and revocation blocks subsequent reads", async () => {
    await role("authenticated",studentA);
    await pg.query("insert into public.lecture_notes(lecture_id,body) values($1,'Private note')",[lecture]);
    await pg.query("insert into public.lecture_bookmarks(lecture_id,id,segment_sequence) values($1,$2,1)",[lecture,randomUUID()]);
    await role("authenticated",studentB);
    for (const table of ["lecture_bookmarks","lecture_notes"]) assert.equal((await pg.query("select * from public."+table)).rows.length,0);
    await denial("42501",() => pg.query("insert into public.lecture_notes(lecture_id,user_id,body) values($1,$2,'Wrong user')",[lecture,studentA]));
    await role("");
    await pg.query("update public.lecture_memberships set revoked_at=now() where user_id=$1",[studentA]);
    await role("authenticated",studentA);
    assert.equal((await sessionRows()).rows.length,0);
    assert.equal((await pg.query("select * from public.lecture_segments")).rows.length,0);
    assert.equal((await pg.query("select * from public.lecture_notes")).rows.length,0);
    assert.equal((await pg.query("select * from realtime.messages")).rows.length,0);
  });
});
