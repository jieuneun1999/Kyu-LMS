import test from 'node:test';
import assert from 'node:assert/strict';
import { taskSnapshot } from '../../src/features/personal-tasks/client.ts';
import { observationLabel, parseObservation } from '../../src/features/simulated-lms/contract.ts';
import { sourceLabel } from '../../src/features/academic-items/provider-label.ts';
import { simulatedLmsConfig } from '../../src/server/integrations/simulated-lms/config.ts';

test('CourseBridge can move origins while preserving the existing material index identity', () => {
  const previous = process.env;
  process.env = { ...previous,
    SIMULATED_LMS_ENABLED: 'true', SIMULATED_LMS_BASE_URL: 'http://localhost:3555',
    SIMULATED_LMS_CLIENT_ID: 'kyu-local', SIMULATED_LMS_TOKEN_KEY: Buffer.alloc(32).toString('base64'),
    NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3444', SUPABASE_SECRET_KEY: 'test-key',
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    SIMULATED_LMS_INDEX_ORIGIN: 'http://127.0.0.1:3555',
  };
  try {
    const configured = simulatedLmsConfig();
    assert.equal(configured.baseUrl, 'http://localhost:3555');
    assert.equal(configured.indexOrigin, 'http://127.0.0.1:3555');
    delete process.env.SIMULATED_LMS_INDEX_ORIGIN;
    assert.equal(simulatedLmsConfig().indexOrigin, configured.baseUrl);
    process.env.SIMULATED_LMS_INDEX_ORIGIN = 'https://example.test/embedded/path';
    assert.throws(() => simulatedLmsConfig(), { code: 'UNAVAILABLE' });
  } finally {
    process.env = previous;
  }
});

const course = { id: 'c0000000-0000-4000-8000-000000000001', name: 'Networking Fundamentals', code: 'NET101', provider: 'simulated_lms',
  provider_metadata: { mode: 'simulation', style: 'teams_style', webUrl: 'http://127.0.0.1:3555/student/classes/x', sourceUrl: 'https://evil.example/' }, synced_at: '2026-11-12T00:00:00Z', stale: false };
const row = (id, type, extra = {}) => ({ id, course_id: course.id, title: `${type} title`, description: 'Body', due_at: type === 'assignment' ? '2026-11-16T15:59:00Z' : null,
  source_url: null, created_at: '2026-11-11T00:00:00Z', updated_at: '2026-11-11T00:00:00Z', synced_at: '2026-11-12T00:00:00Z', stale: false,
  progress: 'todo', priority: 'normal', completed_at: null, version: 1, provider: 'simulated_lms', type,
  provider_metadata: { mode: 'simulation', style: 'teams_style', webUrl: 'http://127.0.0.1:3555/student/assignments/a', materialId: 'b0000000-0000-4000-8000-000000000009', category: 'pdf', fileName: 'Routing.pdf', version: 2 }, ...extra });
const A = 'a0000000-0000-4000-8000-000000000001', R = 'a0000000-0000-4000-8000-000000000002', N = 'a0000000-0000-4000-8000-000000000003';

test('simulated snapshot: work, materials and announcements are separated; status stays unofficial', () => {
  const snap = taskSnapshot({ tasks: [], courses: [course], providerReady: true, providerItems: [
    row(A, 'assignment', { simulated: { state: 'turned_in', submissionId: 'd0000000-0000-4000-8000-000000000001', confirmedAt: '2026-11-12T01:00:00Z', feedback: null, verifiedAt: '2026-11-12T01:00:00Z', officialState: 'unknown' } }),
    row(R, 'resource'), row(N, 'announcement')] });
  assert.deepEqual(snap.tasks.map(i => i.id), [A], 'only the assignment is work');
  const work = snap.tasks[0];
  assert.equal(work.source, 'simulated_lms'); assert.equal(work.officialStatus, 'unknown'); assert.equal(work.sourceUrl, undefined);
  assert.equal(work.providerLink, 'http://127.0.0.1:3555/student/assignments/a');
  assert.equal(observationLabel(work.simulated), 'Simulation confirmed');
  assert.equal(snap.materials[0].material.fileName, 'Routing.pdf'); assert.equal(snap.materials[0].material.version, 2);
  assert.equal(snap.events[0].id, N); assert.equal(snap.events[0].source, 'simulated_lms'); assert.equal(snap.events[0].isDemo, false);
  assert.equal(snap.courses[0].sourceUrl, undefined, 'simulated course metadata never becomes an outbound source link');
  assert.equal(snap.courses[0].providerLink, `/api/courses/${course.id}/provider`, 'simulated course uses an owner-authorized server redirect rather than a Microsoft fallback');
  assert.equal(snap.courses[0].itemCount, 1);
});

test('simulated rows are rejected when they do not identify as a simulation or point at a non-simulated course', () => {
  assert.throws(() => taskSnapshot({ tasks: [], courses: [course], providerItems: [row(A, 'assignment', { provider_metadata: { mode: 'live' } })] }));
  assert.throws(() => taskSnapshot({ tasks: [], courses: [{ ...course, provider: 'google_classroom', provider_metadata: {} }], providerItems: [row(A, 'assignment')] }));
});

test('Teams branding keeps CourseBridge explicitly simulated', () => {
  assert.equal(sourceLabel('simulated_lms'), 'Simulated Microsoft Teams');
  assert.notEqual(sourceLabel('simulated_lms'), sourceLabel('microsoft_teams'));
  assert.equal(observationLabel(parseObservation({ state: 'returned', confirmedAt: '2026-11-12T01:00:00Z', feedback: { text: 'Good', at: '2026-11-12T02:00:00Z' } })), 'Returned · Simulation confirmed');
  assert.equal(observationLabel(null), 'Not turned in');
  assert.equal(parseObservation({ state: 'submitted' }), null);
});

test('no screen in Kyu or the simulated Teams app calls it CourseBridge any more', async () => {
  const { readdir, readFile: read } = await import('node:fs/promises');
  const root = new URL('../../', import.meta.url);
  async function files(dir) {
    const entries = await readdir(new URL(dir, root), { withFileTypes: true });
    const nested = await Promise.all(entries.map(entry => entry.isDirectory() ? files(dir + entry.name + '/') : [dir + entry.name]));
    return nested.flat().filter(name => /\.(tsx?|css)$/.test(name));
  }
  const userFacing = [...await files('src/'), ...await files('coursebridge/src/app/'), ...await files('coursebridge/src/components/'), 'coursebridge/src/server/api.ts'];
  const offenders = [];
  for (const name of userFacing) {
    const text = await read(new URL(name, root), 'utf8');
    if (/(?<![A-Za-z])CourseBridge(?![A-Za-z(])/.test(text)) offenders.push(name);
  }
  assert.deepEqual(offenders, [], 'internal identifiers such as CourseBridgeClient may stay; the word itself may not');
  const consent = await read(new URL('coursebridge/src/app/oauth/authorize/page.tsx', root), 'utf8');
  assert.match(consent, /It is not Microsoft’s service and gives no Microsoft or school-account access/, 'the simulation stays disclosed');
});
