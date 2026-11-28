import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('teacher post requests replay a confirmed assignment and distinguish new intentional posts', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create schema kyu_private;
      create table auth.users (id uuid primary key);
      create table public.connected_accounts (id uuid primary key, user_id uuid, provider text, connection_status text);
      create table public.courses (id uuid primary key, user_id uuid, provider text, connected_account_id uuid, classroom_role text, stale boolean);
      create table public.academic_items (id uuid primary key, course_id uuid references public.courses(id), title text);
      create table public.provider_submissions (item_id uuid primary key references public.academic_items(id), official_state text);`);
    const [teacher, student, account, studentAccount, course, studentCourse, first, second, retried, existing] = Array.from({ length: 10 }, randomUUID);
    await db.query('insert into auth.users(id) values ($1),($2)', [teacher, student]);
    await db.query("insert into public.connected_accounts values ($1,$2,'google_classroom','connected'),($3,$4,'google_classroom','read_only')", [account,teacher,studentAccount,student]);
    await db.query("insert into public.courses values ($1,$2,'google_classroom',$3,'teacher',false),($4,$5,'google_classroom',$6,'student',false)", [course,teacher,account,studentCourse,student,studentAccount]);
    await db.query("insert into public.academic_items values ($1,$2,'Existing assignment')", [existing, studentCourse]);
    await db.query("insert into public.provider_submissions values ($1,'submitted')", [existing]);
    await db.exec(await readFile(new URL('../../supabase/migrations/20261128170000_classroom_teacher_post_requests.sql', import.meta.url), 'utf8'));
    assert.deepEqual((await db.query(`select a.title, s.official_state from public.academic_items a
      join public.provider_submissions s on s.item_id = a.id where a.id = $1`, [existing])).rows,
      [{ title: 'Existing assignment', official_state: 'submitted' }]);
    const digest = 'b'.repeat(64);
    const call = async (action, request, { user=teacher, classId=course, hash=digest, workId=null } = {}) =>
      (await db.query('select public.kyu_classroom_teacher_post_request($1,$2,$3,$4,$5,$6) as result',
        [action,user,classId,request,hash,workId])).rows[0].result;
    await db.exec('set role service_role');
    const contenders = await Promise.all([call('reserve',first), call('reserve',first)]);
    assert.deepEqual(contenders.map(result => result.status).sort(), ['pending','reserved']);
    assert.deepEqual(await call('reserve',first,{hash:'c'.repeat(64)}), {status:'conflict'});
    assert.deepEqual(await call('record',first,{workId:'provider-first'}), {status:'posted',workId:'provider-first'});
    assert.deepEqual(await call('reserve',first), {status:'posted',workId:'provider-first'});
    assert.deepEqual(await call('reserve',second), {status:'reserved'});
    assert.deepEqual(await call('record',second,{workId:'provider-second'}), {status:'posted',workId:'provider-second'});
    assert.deepEqual(await call('reserve',retried), {status:'reserved'});
    assert.deepEqual(await call('reject',retried), {status:'retryable'});
    assert.deepEqual(await call('reserve',retried), {status:'reserved'});
    assert.deepEqual(await call('reserve',first,{user:student}), {status:'denied'});
    assert.deepEqual(await call('reserve',first,{user:student,classId:studentCourse}), {status:'denied'});
    await db.exec('reset role; set role authenticated');
    await assert.rejects(call('reserve',first), /permission denied/);
  } finally {
    await db.close();
  }
});
