import test from 'node:test';
import assert from 'node:assert/strict';
import { taskSnapshot } from '../../src/features/personal-tasks/client.ts';
import { observationLabel, parseObservation } from '../../src/features/simulated-lms/contract.ts';
import { sourceLabel } from '../../src/features/academic-items/provider-label.ts';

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
