import { setupLectureRealtime } from "../helpers/lecture-realtime-sandbox.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';

const MODEL = 'nvidia:nvidia/nemotron-3.5-embed-1b:2048';

test('a teacher indexes a course file once and only students shown that post can read it', async () => {
  const db = new PGlite({ extensions: { vector } });
  try {
    await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
      create schema auth; create schema extensions; create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
      grant usage on schema auth to anon, authenticated, service_role;`);
    await setupLectureRealtime(db);
    const migrations = new URL('../../supabase/migrations/', import.meta.url);
    for (const filename of (await readdir(migrations)).sort()) {
      if (filename.endsWith('.sql')) await db.exec(await readFile(new URL(filename, migrations), 'utf8'));
    }

    const people = { teacher: randomUUID(), enrolled: randomUUID(), unassigned: randomUUID(), outsider: randomUUID() };
    await db.query('insert into auth.users (id) values ($1),($2),($3),($4)', Object.values(people));
    const accounts = {}, courses = {};
    for (const [who, user] of Object.entries(people)) {
      accounts[who] = randomUUID();
      courses[who] = randomUUID();
      await db.query(`insert into public.connected_accounts (id,user_id,provider,provider_user_id,connection_status,environment)
        values ($1,$2,'google_classroom',$3,'read_only','development')`, [accounts[who], user, `google-${who}`]);
      await db.query(`insert into public.courses (id,user_id,provider,connected_account_id,external_course_id,name,stale,classroom_role)
        values ($1,$2,'google_classroom',$3,$4,'Object-Oriented Programming',false,$5)`,
        [courses[who], user, accounts[who], who === 'outsider' ? '88' : '77', who === 'teacher' ? 'teacher' : 'student']);
    }
    const enrolledItem = randomUUID();
    await db.query(`insert into public.academic_items (id,user_id,course_id,provider,connected_account_id,external_id,type,title,stale,provider_metadata)
      values ($1,$2,$3,'google_classroom',$4,'material:77:post1','resource','Lesson 1',false,'{}')`,
      [enrolledItem, people.enrolled, courses.enrolled, accounts.enrolled]);
    await db.query(`insert into public.academic_items (id,user_id,course_id,provider,connected_account_id,external_id,type,title,stale,provider_metadata)
      values ($1,$2,$3,'google_classroom',$4,'material:88:post1','resource','Lesson 1',false,'{}')`,
      [randomUUID(), people.outsider, courses.outsider, accounts.outsider]);

    const call = async (action, args = {}, user = people.teacher) =>
      (await db.query('select public.kyu_ai_knowledge($1,$2,$3) result', [action, user, args])).rows[0].result;
    const wide = [1, ...Array(2047).fill(0)];
    await db.exec('set role service_role');

    const scan = await call('begin_google_discovery', { accountId: accounts.teacher });
    assert.deepEqual(await call('discover_google', {
      accountId: accounts.teacher, scanId: scan.scanId, completed: [{ courseId: '77', kind: 'material' }],
      materials: [{ key: 'material:post1:drive1', courseId: '77', title: 'OOP Lesson 1.pdf', state: 'permission_required', hash: 'f'.repeat(64) }],
    }), { accepted: true });

    const lease = await call('claim_google', {});
    assert.equal(lease.ownerId ?? lease.userId, people.teacher, 'indexing downloads with the teacher grant');
    assert.equal(lease.accountId, accounts.teacher);
    assert.deepEqual(await call('finish', {
      jobId: lease.jobId, leaseId: lease.leaseId, itemId: lease.itemId, model: MODEL, dimensions: 2048,
      parser: 'kyu-documents-v1', chunker: 'kyu-structure-v1',
      chunks: [{ sequence: 0, location: { page: 1 }, text: 'Encapsulation hides internal invariants behind methods.', vector: wide }],
    }), { accepted: true });
    assert.equal(await call('claim_google', {}), null, 'one shared index, no per-student jobs');

    const ask = (who) => call('retrieve', { courseId: courses[who], query: 'encapsulation invariants', model: MODEL, dimensions: 2048, vector: wide }, people[who]);
    const enrolledHits = await ask('enrolled');
    assert.equal(enrolledHits.length, 1, 'an enrolled student shown the post reads the teacher index');
    assert.equal(enrolledHits[0].itemId, enrolledItem);
    assert.equal(enrolledHits[0].externalCourse, '77');
    assert.equal((await call('retrieve_lexical', { courseId: courses.enrolled, query: 'encapsulation' }, people.enrolled)).length, 1);
    assert.deepEqual(await ask('unassigned'), [], 'a classmate without that post sees nothing');
    assert.deepEqual(await ask('outsider'), [], 'the same post id in another class is not a match');

    const status = await call('lookup', { courseId: courses.enrolled }, people.enrolled);
    assert.deepEqual(status.map(row => [row.title, row.status, row.itemId]), [['OOP Lesson 1.pdf', 'indexed', enrolledItem]]);
    assert.deepEqual(await call('lookup', { courseId: courses.unassigned }, people.unassigned), []);

    await db.exec('reset role');
    await db.query(`update public.academic_items set stale = true where id = $1`, [enrolledItem]);
    await db.exec('set role service_role');
    assert.deepEqual(await ask('enrolled'), [], 'access ends when the post leaves the student\'s synced classwork');

    await db.exec('reset role; set role authenticated');
    await assert.rejects(db.query('select * from kyu_private.ai_reader_access'), { code: '42501' });
  } finally { await db.close(); }
});
