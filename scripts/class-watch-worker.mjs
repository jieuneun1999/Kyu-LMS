// Looks for new Classroom posts in classes people have open. See src/server/sync/class-watch.ts.
// Separate from the sync worker, so stopping kyu-class-watch.service leaves the one-minute sync running.
//   --dry-run  logs changes without making any account due.
import { setTimeout as pause } from 'node:timers/promises';
import { CLASS_WATCH_TICK_MS, ClassWatcher } from '../src/server/sync/class-watch.ts';
import { classWatchStore } from '../src/server/sync/class-watch-store.ts';
import { checkClassroomCourse } from '../src/server/integrations/google-classroom/class-check.ts';
import { googleConnection } from '../src/server/integrations/google-classroom/connection.ts';

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
  throw new Error('Configure Supabase URL and service key before starting the class watch.');
}

const dryRun = process.argv.includes('--dry-run');
// For a trial: Classroom course IDs separated by commas. Leave it unset to watch every open class.
const only = (process.env.KYU_CLASS_WATCH_COURSES ?? '').split(',').map((id) => id.trim()).filter(Boolean);
if (only.some((id) => !/^[0-9]{1,32}$/.test(id))) throw new Error('KYU_CLASS_WATCH_COURSES must be Classroom course IDs.');

const store = classWatchStore({ only });
const connection = googleConnection();
const watcher = new ClassWatcher({
  listWatched: store.listWatched,
  markDue: dryRun ? async () => {} : store.markDue,
  check: async (account) => {
    const grant = await connection.currentGrant(account.userId).catch(() => null);
    if (!grant || grant.accountId !== account.accountId) return { feeds: {}, problem: 'no_grant' };
    return checkClassroomCourse({ courseId: account.courseId, teacher: account.teacher, scopes: grant.scopes, accessToken: grant.accessToken });
  },
});

const shutdown = new AbortController();
process.on('SIGINT', () => shutdown.abort());
process.on('SIGTERM', () => shutdown.abort());

console.log(JSON.stringify({ event: 'class_watch_started', dryRun, trialClasses: only.length }));
const totals = { ticks: 0, checked: 0, changed: 0, failed: 0, paused: 0, classes: 0 };
while (!shutdown.signal.aborted) {
  const startedAt = Date.now();
  const tick = await watcher.tick();
  totals.ticks += 1;
  totals.checked += tick.checked;
  totals.changed += tick.changed;
  totals.failed += tick.failed ? 1 : 0;
  totals.paused += tick.paused ? 1 : 0;
  totals.classes = tick.classes;
  if (totals.ticks === 20) {
    console.log(JSON.stringify({ event: 'class_watch_summary', ...totals }));
    Object.assign(totals, { ticks: 0, checked: 0, changed: 0, failed: 0, paused: 0 });
  }
  // Ticks never overlap: a slow one pushes the next one back.
  await pause(Math.max(1_000, CLASS_WATCH_TICK_MS - (Date.now() - startedAt)), undefined, { signal: shutdown.signal }).catch(() => {});
}
console.log(JSON.stringify({ event: 'class_watch_stopped' }));
