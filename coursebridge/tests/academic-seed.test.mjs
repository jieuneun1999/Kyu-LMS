import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import test from 'node:test';
import pg from 'pg';
import { storageAuth, storageEnvironment, storageKey } from './storage-fixture.mjs';

const target = process.env.COURSEBRIDGE_SEED_TEST_DATABASE_URL;
const run = promisify(execFile);

test('seven-subject seed is repeatable and keeps the restricted class and private objects', { skip: !target }, async () => {
  const url = new URL(target);
  assert.equal(url.hostname, '127.0.0.1');
  assert.match(url.pathname, /^\/coursebridge_fixture_[a-z0-9_]+$/);
  const objects = new Map();
  const storage = createServer(async (req, res) => {
    if (await storageAuth(req,res)) return;
    if (req.method !== 'POST' || req.headers.apikey !== storageKey || !req.headers.authorization?.startsWith('Bearer ')) { res.writeHead(401).end(); return; }
    const body = [];
    for await (const bytes of req) body.push(bytes);
    objects.set(req.url, Buffer.concat(body));
    res.writeHead(200).end();
  });
  const db = new pg.Client({ connectionString: target });
  await db.connect();
  await new Promise(resolve => storage.listen(0, '127.0.0.1', resolve));
  try {
    const count = async table => (await db.query(`select count(*)::int as n from coursebridge.${table}`)).rows[0].n;
    assert.equal(await count('cb_classes'), 0, 'seed test must start on a fresh disposable schema');
    const env = { ...process.env,
      COURSEBRIDGE_BACKEND: 'supabase', COURSEBRIDGE_FIXTURE_DATABASE_URL: target,
      ...storageEnvironment(`http://127.0.0.1:${storage.address().port}`), COURSEBRIDGE_SEED_PASSWORD: 'academic-fixture-test-password',
    };
    const args = ['--conditions=react-server', 'scripts/seed-academic.mjs'];
    await run(process.execPath, args, { env, timeout: 60_000 });
    assert.equal(await count('cb_classes'), 0, 'the default command only describes the target');
    await run(process.execPath, [...args, '--apply'], { env, timeout: 60_000 });
    await run(process.execPath, [...args, '--apply'], { env, timeout: 60_000 });
    assert.equal(await count('cb_classes'), 7);
    assert.equal(await count('cb_enrollments'), 13);
    assert.equal(await count('cb_material_versions'), 8);
    assert.equal(await count('cb_submissions'), 1);
    assert.equal(objects.size, 9);
    const { rows } = await db.query(`select c.code, m.current_version, count(e.student_id)::int as enrolled
      from coursebridge.cb_classes c join coursebridge.cb_materials m on m.class_id = c.id
      join coursebridge.cb_enrollments e on e.class_id = c.id group by c.code,m.current_version`);
    assert.deepEqual(rows.find(r => r.code === 'NET'), { code: 'NET', current_version: 2, enrolled: 2 });
    assert.deepEqual(rows.find(r => r.code === 'TECH'), { code: 'TECH', current_version: 1, enrolled: 1 });
  } finally {
    await db.end();
    await new Promise(resolve => storage.close(resolve));
  }
});
