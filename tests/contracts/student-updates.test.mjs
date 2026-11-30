import test from 'node:test';
import assert from 'node:assert/strict';
import { taskSnapshot } from '../../src/features/personal-tasks/client.ts';
import { useAcademicStore } from '../../src/stores/academic-store.ts';

const course = { id: 'a3000000-1111-4000-8000-000000000001', name: 'Database Systems', code: 'BSIT 2A', provider: 'google_classroom', provider_metadata: {}, synced_at: '2026-11-30T02:00:00Z', stale: false };
const announcement = { id: 'a4000000-1111-4000-8000-000000000009', course_id: course.id, type: 'announcement', title: 'No class today', description: 'No class today', due_at: null, source_url: null, created_at: '2026-11-30T01:00:00Z', updated_at: '2026-11-30T01:00:00Z', synced_at: course.synced_at, stale: false, provider_metadata: {}, progress: 'todo', completed_at: null, version: 1 };
const data = changes => ({ tasks: [], courses: [course], providerItems: [announcement], providerReady: true, ...changes });
const ok = value => Response.json({ ok: true, ownerId: 'A', data: value });
const failed = () => Response.json({ ok: false, error: { code: 'UNAVAILABLE', message: 'Try again' } }, { status: 503 });
const store = () => useAcademicStore.getState();

async function withStore(run) {
  const original = { fetch: globalThis.fetch, localStorage: globalThis.localStorage };
  const saved = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: {
    getItem: key => saved.get(key) ?? null, setItem: (key, value) => { saved.set(key, String(value)); }, removeItem: key => { saved.delete(key); },
  } });
  try { await run(); } finally {
    globalThis.fetch = original.fetch;
    store().resetSession();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: original.localStorage });
  }
}

test('retrying after a failed background refresh never returns to the full-page loading screen', async () => {
  await withStore(async () => {
    store().startSession('A');
    assert.equal(store().taskStatus, 'loading');
    globalThis.fetch = async () => ok(data());
    await store().loadTasks();
    globalThis.fetch = async () => failed();
    await store().loadTasks();
    assert.equal(store().taskStatus, 'error');
    let during;
    globalThis.fetch = async () => { during = store().taskStatus; return ok(data()); };
    await store().loadTasks();
    assert.equal(during, 'refreshing');
    assert.equal(store().taskStatus, 'ready');
  });
});

test('read announcements stay read after a reload, for that student only', async () => {
  await withStore(async () => {
    globalThis.fetch = async () => ok(data());
    store().startSession('A');
    await store().loadTasks();
    assert.equal(store().events[0].isRead, false);
    store().setEventsRead([announcement.id], true);
    store().resetSession();
    store().startSession('A');
    await store().loadTasks();
    assert.equal(store().events[0].isRead, true);
    store().setEventsRead([announcement.id], false);
    await store().loadTasks();
    assert.equal(store().events[0].isRead, false);
    store().setEventsRead([announcement.id], true);
    globalThis.fetch = async () => Response.json({ ok: true, ownerId: 'B', data: data() });
    store().startSession('B');
    await store().loadTasks();
    assert.equal(store().events[0].isRead, false);
  });
});

test('announcements removed at the source disappear, but stay visible during a connection outage', () => {
  const removed = [{ ...announcement, stale: true }];
  assert.equal(taskSnapshot(data({ providerItems: removed })).events.length, 0);
  assert.equal(taskSnapshot(data({ courses: [{ ...course, stale: true }], providerItems: removed })).events.length, 1);
});

test('the permission button asks for announcements whenever they are missing', async () => {
  const { classroomUpgradeMode } = await import('../../src/features/updates/announcements.ts');
  const scope = name => `https://www.googleapis.com/auth/${name}`;
  const pdf = [scope('classroom.courseworkmaterials.readonly'), scope('drive.readonly')];
  const announcements = scope('classroom.announcements.readonly');
  assert.equal(classroomUpgradeMode({ pdfAccessRequired: true, missingOptionalScopes: [announcements, ...pdf] }), 'optional');
  assert.equal(classroomUpgradeMode({ pdfAccessRequired: false, missingOptionalScopes: [announcements] }), 'optional');
  assert.equal(classroomUpgradeMode({ pdfAccessRequired: true, missingOptionalScopes: pdf }), 'drive');
  assert.equal(classroomUpgradeMode({ pdfAccessRequired: false, missingOptionalScopes: [] }), null);
});

test('classes tell a missing permission apart from a failed read and from no announcements', async () => {
  const { announcementAccess } = await import('../../src/features/updates/announcements.ts');
  const access = family => announcementAccess(taskSnapshot(data({
    courses: [{ ...course, ...(family ? { resource_families: { announcements: family } } : {}) }],
  })).courses[0]);
  assert.equal(access({ status: 'missing_scope', errorCode: 'MISSING_SCOPE' }), 'permission');
  // The student already granted access, so asking again would not help.
  assert.equal(access({ status: 'missing_scope', errorCode: 'FORBIDDEN' }), 'unavailable');
  assert.equal(access({ status: 'failed', errorCode: 'UNAVAILABLE' }), 'unavailable');
  assert.equal(access({ status: 'complete', errorCode: null }), 'available');
  assert.equal(access({ status: 'skipped', errorCode: null }), 'available');
  assert.equal(access(undefined), 'available');
});

test('refreshes arriving while one is running become a single follow-up', async () => {
  const { coalesce } = await import('../../src/lib/coalesce.ts');
  const finish = [];
  const refresh = coalesce(() => new Promise(resolve => finish.push(resolve)));
  const settle = () => new Promise(resolve => setImmediate(resolve));
  refresh(); refresh(); refresh();
  assert.equal(finish.length, 1);
  finish[0](); await settle();
  assert.equal(finish.length, 2);
  finish[1](); await settle();
  assert.equal(finish.length, 2);
  refresh();
  assert.equal(finish.length, 3);
  finish[2](); await settle();
});
