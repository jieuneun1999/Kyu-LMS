import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = new URL('../../coursebridge/supabase/migrations/20261114090000_coursebridge.sql', import.meta.url);
const storage = new URL('../../coursebridge/supabase/migrations/20261114090100_private_storage.sql', import.meta.url);

test('CourseBridge migration preserves provider roles and keeps storage private', async () => {
  const db = new PGlite();
  try {
    await db.exec('create role anon nologin; create role authenticated nologin; create role cb_test_login noinherit;');
    await db.transaction(async (tx) => tx.exec(await readFile(migration, 'utf8')));
    await db.exec(`grant cb_app, cb_runtime to cb_test_login;
      create schema storage;
      create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);`);
    await db.exec(await readFile(storage, 'utf8'));
    const { rows: buckets } = await db.query('select id, public, file_size_limit from storage.buckets order by id');
    assert.deepEqual(buckets.map(row => [row.id, row.public, Number(row.file_size_limit)]), [
      ['coursebridge-materials', false, 10485760], ['coursebridge-submissions', false, 10485760],
    ]);

    const { rows: people } = await db.query(`insert into coursebridge.cb_people(email,password_hash,role,display_name)
      values ('t@example.test','test','teacher','Teacher'), ('a@example.test','test','student','Student A'),
      ('b@example.test','test','student','Student B') returning id`);
    const [teacher, a, b] = people.map(row => row.id);
    const { rows: [course] } = await db.query(`insert into coursebridge.cb_classes (title, code, section, join_code, owner_id)
      values ('Networking', 'NET', 'A', 'NETA23', $1) returning id`, [teacher]);
    await db.query('insert into coursebridge.cb_enrollments (class_id,student_id) values ($1,$2)', [course.id, a]);

    await db.transaction(async tx => {
      await tx.exec('set local session authorization cb_test_login; set local role cb_runtime;');
      assert.equal((await tx.query('select id from coursebridge.cb_people')).rows.length, 3);
      await tx.query('set local role cb_app');
      await tx.query("select set_config('cb.uid', $1, true)", [a]);
      assert.deepEqual((await tx.query('select id from coursebridge.cb_classes')).rows, [course]);
      await tx.query("select set_config('cb.uid', $1, true)", [b]);
      assert.deepEqual((await tx.query('select id from coursebridge.cb_classes')).rows, []);
    });

    const denied = async (role, sql) => await assert.rejects(db.transaction(async tx => {
      if (role === 'cb_app' || role === 'cb_runtime') await tx.exec('set local session authorization cb_test_login');
      await tx.exec(`set local role ${role}`);
      await tx.query(sql);
    }), /permission denied/);
    await denied('cb_app', 'select password_hash from coursebridge.cb_people');
    await denied('cb_app', 'select * from coursebridge.cb_idempotency');
    await denied('cb_runtime', 'select * from coursebridge.cb_classes');
    await denied('authenticated', 'select * from coursebridge.cb_submissions');
    await denied('anon', "select coursebridge.cb_join_class('NETA23')");
  } finally {
    await db.close();
  }
});
