import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { pdf } from '../scripts/fixtures.mjs';
import { storageAuth, storageEnvironment, storageKey } from './storage-fixture.mjs';

const databaseUrl = process.env.COURSEBRIDGE_TEST_DATABASE_URL;

test('native PostgreSQL preserves concurrent submission receipts and authorized private files', { skip: !databaseUrl }, async () => {
  const target = new URL(databaseUrl);
  assert.equal(target.hostname, '127.0.0.1');
  assert.notEqual(target.pathname, '/postgres');
  const objects = new Map();
  const storage = createServer(async (req, res) => {
    if (await storageAuth(req,res)) return;
    const path = req.url.replace('/authenticated/', '/');
    if (req.headers.apikey !== storageKey || !req.headers.authorization?.startsWith('Bearer ')) { res.writeHead(401).end(); return; }
    if (req.method === 'POST') {
      const body = [];
      for await (const chunk of req) body.push(chunk);
      objects.set(path, Buffer.concat(body));
      res.writeHead(200).end();
    } else if (req.method === 'GET') {
      const body = objects.get(path);
      res.writeHead(body ? 200 : 404).end(body);
    } else if (req.method === 'DELETE') {
      objects.delete(path);
      res.writeHead(200).end();
    } else res.writeHead(405).end();
  });
  await new Promise(resolve => storage.listen(0, '127.0.0.1', resolve));
  process.env.COURSEBRIDGE_BACKEND = 'supabase';
  process.env.COURSEBRIDGE_DATABASE_URL = databaseUrl;
  Object.assign(process.env, storageEnvironment(`http://127.0.0.1:${storage.address().port}`));
  try {
    const { createSubmission, listSubmissions } = await import('../src/server/student.ts');
    const { patchAssignment, returnSubmission, submissionFile } = await import('../src/server/teacher.ts');
    const { readPrivate } = await import('../src/server/files.ts');
    const [teacher, student, assignment] = [
      '7f7ca47d-6184-4b77-bb5e-67bfd52828e2', '29a112aa-1165-41bc-b615-c31fbbad507e', '667886d0-6129-45bc-b754-c6c5b385f586',
    ];
    const file = () => new File([pdf('CourseBridge native transaction', ['One receipt is returned for the same submission.'])], 'fixture.pdf', { type: 'application/pdf' });
    const submission = () => {
      const form = new FormData();
      form.append('assignmentId', assignment);
      form.append('file', file());
      return form;
    };
    const first = await Promise.all([
      createSubmission(student, 'native-postgres-replay', submission()),
      createSubmission(student, 'native-postgres-replay', submission()),
    ]);
    assert.deepEqual(first[0], first[1]);
    assert.equal(first[0].body.submission.status, 'turned_in');
    assert.equal(objects.size, 1);
    const download = await submissionFile(teacher, first[0].body.submission.id);
    assert.equal(download.fileName, 'fixture.pdf');
    await patchAssignment(teacher, assignment, "1", { maxPoints: 20 });
    const sendGrade = () => returnSubmission(teacher, first[0].body.submission.id, {
      grade: 0, submissionVersion: first[0].body.submission.version, feedback: "Check the routing diagram.",
    });
    const [graded, replay] = await Promise.all([sendGrade(), sendGrade()]);
    assert.deepEqual(replay, graded);
    assert.equal(graded.status, "returned");
    assert.deepEqual([graded.grade.score, graded.grade.maxPoints], [0, 20]);
    assert.deepEqual((await listSubmissions(student, assignment))[0], graded);
    const [path] = objects.keys();
    objects.set(path, Buffer.from('tampered'));
    await assert.rejects(readPrivate(path.split('/').slice(-2).join('/').replace('coursebridge-', ''), download.sha256), /integrity check failed/);
  } finally {
    await globalThis.courseBridgePool?.end();
    await new Promise(resolve => storage.close(resolve));
  }
});
