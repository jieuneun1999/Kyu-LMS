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
if (!once) {
  throw new Error('Run academic-sync-worker with --once.');
}

const maxAccounts = intFlag('max-accounts', DEFAULT_MAX_ACCOUNTS, 1, 200);
const maxWallMs = intFlag('max-wall-ms', DEFAULT_MAX_WALL_MS, 5_000, 300_000);
const perAccountTimeoutMs = intFlag('per-account-timeout-ms', DEFAULT_PER_ACCOUNT_TIMEOUT_MS, 5_000, 180_000);

const shutdown = new AbortController();
process.on('SIGINT', () => shutdown.abort(new Error('SIGINT')));
process.on('SIGTERM', () => shutdown.abort(new Error('SIGTERM')));

const summary = await runDueAccountSyncBatch({
  maxAccounts,
  maxWallMs,
  perAccountTimeoutMs,
  signal: shutdown.signal,
});

console.log(JSON.stringify({ event: 'academic_sync_batch_complete', ...summary }));
if (summary.claimFailed) {
  process.exitCode = 1;
}
