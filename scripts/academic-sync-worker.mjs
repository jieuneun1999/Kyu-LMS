import { setTimeout as pause } from 'node:timers/promises';
import {
  DEFAULT_MAX_ACCOUNTS,
  DEFAULT_MAX_WALL_MS,
  DEFAULT_PER_ACCOUNT_TIMEOUT_MS,
  runDueAccountSyncBatch,
} from '../src/server/sync/scheduler.ts';

function intFlag(name, fallback, min, max) {
  const prefix = `--${name}=`;
  const arg = process.argv.find((value) => value.startsWith(prefix));
  if (!arg) return fallback;
  const parsed = Number(arg.slice(prefix.length));
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid --${name} value.`);
  }
  return parsed;
}

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
  throw new Error('Configure Supabase URL and service key before starting academic sync worker.');
}

const once = process.argv.includes('--once');
const loop = process.argv.includes('--loop');
if (once === loop) {
  throw new Error('Run academic-sync-worker with exactly one of --once or --loop.');
}

const maxAccounts = intFlag('max-accounts', DEFAULT_MAX_ACCOUNTS, 1, 200);
const maxWallMs = intFlag('max-wall-ms', DEFAULT_MAX_WALL_MS, 5_000, 300_000);
const perAccountTimeoutMs = intFlag('per-account-timeout-ms', DEFAULT_PER_ACCOUNT_TIMEOUT_MS, 5_000, 180_000);
const concurrency = intFlag('concurrency', 4, 1, 8);
const idleMs = intFlag('idle-ms', 10_000, 1_000, 300_000);

const shutdown = new AbortController();
process.on('SIGINT', () => shutdown.abort(new Error('SIGINT')));
process.on('SIGTERM', () => shutdown.abort(new Error('SIGTERM')));

if (once) {
  const summary = await runDueAccountSyncBatch({ maxAccounts, maxWallMs, perAccountTimeoutMs, signal: shutdown.signal });
  console.log(JSON.stringify({ event: 'academic_sync_batch_complete', ...summary }));
  if (summary.claimFailed) process.exitCode = 1;
} else {
  // Each lane claims one due account at a time; leases keep lanes (and manual syncs) off the same account.
  await Promise.all(Array.from({ length: concurrency }, async (_, lane) => {
    while (!shutdown.signal.aborted) {
      const summary = await runDueAccountSyncBatch({ maxAccounts: 1, maxWallMs, perAccountTimeoutMs, signal: shutdown.signal });
      if (summary.claimed) console.log(JSON.stringify({ event: 'academic_sync_account', lane, ...summary }));
      if (!summary.claimed || summary.claimFailed) {
        await pause(summary.claimFailed ? idleMs * 3 : idleMs, undefined, { signal: shutdown.signal }).catch(() => {});
      }
    }
  }));
}
