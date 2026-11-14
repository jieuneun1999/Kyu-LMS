import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';

test('knowledge leases, index activation, cross-user isolation and suppression', async () => {
  const db = new PGlite({ extensions: { vector } });
  try {
    await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
      create schema auth; create schema extensions; create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
      grant usage on schema auth to anon, authenticated, service_role;`);
    const migrations = new URL('../../supabase/migrations/', import.meta.url);
    for (const filename of (await readdir(migrations)).sort()) {
      if (filename.endsWith('.sql')) await db.exec(await readFile(new URL(filename, migrations), 'utf8'));
    }
    const [owner, other, account, course, item, externalClass, material] = Array.from({ length: 7 }, () => randomUUID());
    await db.query('insert into auth.users (id) values ($1),($2)', [owner, other]);
    await db.query(`insert into public.connected_accounts (id,user_id,provider,provider_user_id,connection_status,environment)
      values ($1,$2,'simulated_lms','native-fixture','connected','development')`, [account, owner]);
    await db.query(`insert into public.courses (id,user_id,provider,connected_account_id,external_course_id,name,stale)
      values ($1,$2,'simulated_lms',$3,$4,'Networking',false)`, [course, owner, account, externalClass]);
    await db.query(`insert into public.academic_items (id,user_id,course_id,provider,connected_account_id,external_id,type,title,stale,provider_metadata)
      values ($1,$2,$3,'simulated_lms',$4,$5,'resource','Routing guide',false,$6)`, [item, owner, course, account, material,
      { materialId: material, mimeType: 'application/pdf', sha256: 'a'.repeat(64), version: 1 }]);
    const call = async (action, args = {}, user = owner) => (await db.query('select public.kyu_ai_knowledge($1,$2,$3) result', [action, user, args])).rows[0].result;
    const discover = { accountId: account, namespace: 'disposable-coursebridge' };
    const vectorValue = [1, ...Array(383).fill(0)];
    const query = { courseId: course, query: 'routing', vector: vectorValue, model: 'test-only' };
    await db.exec('set role service_role');
    await call('discover', discover);
    await call('discover', discover);
    const lease = await call('claim');
    assert.equal(lease.itemId, item);
    assert.equal(await call('claim'), null);
    const finish = { jobId: lease.jobId, leaseId: lease.leaseId, itemId: item, model: 'test-only', parser: 'test', chunker: 'test', chunks: [
      { sequence: 0, location: { page: 1 }, text: 'Routing chooses the longest prefix.', vector: vectorValue },
    ] };
    assert.deepEqual(await call('finish', finish), { accepted: true });
    assert.equal((await call('retrieve', query))[0].location.page, 1);
    assert.deepEqual(await call('retrieve', query, other), []);
    assert.equal(await call('citation', { itemId: item }, other), null);
    assert.equal((await call('citation', { itemId: item })).materialId, material);
    const [{ sourceId }] = await call('lookup', { courseId: course });
    await call('reembed', { sourceId });
    assert.equal((await call('retrieve', query)).length, 1);
    const candidate = await call('claim');
    assert.notEqual(candidate.jobId, lease.jobId);
    await call('delete', { sourceId });
    await call('discover', discover);
    assert.equal(await call('claim'), null);
    assert.deepEqual(await call('retrieve', query), []);
    assert.equal(await call('citation', { itemId: item }), null);
    await db.exec('reset role; set role authenticated');
    await assert.rejects(call('retrieve', query), { code: '42501' });
  } finally { await db.close(); }
});
