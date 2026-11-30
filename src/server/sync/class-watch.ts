/**
 * Class watch: while someone has Kyu open, one connected account checks each of their Classroom classes for new,
 * edited or removed posts. A change only makes the accounts watching that class due for their normal sync, which
 * keeps its own lease, so a full sync still runs at most once per account at a time. The one-minute sync remains
 * the backup. This runs in its own process, so stopping it leaves normal sync untouched.
 */
export const CLASS_WATCH_TICK_MS = 15_000;
export const MAX_CLASSES_PER_TICK = 20;
/** A class change never makes an account due if its last sync began less than this long ago. */
export const MIN_ACCOUNT_GAP_MS = 20_000;
const MAX_CONCURRENT_CHECKS = 3;
/** A sync already running can overwrite the new due time, so keep asking until each account has synced, up to this many times. */
const MAX_DUE_ATTEMPTS = 4;
const DENIED_COOLDOWN_MS = 5 * 60_000;
const NO_GRANT_COOLDOWN_MS = 30_000;
const MIN_PAUSE_MS = 60_000;
const MAX_PAUSE_MS = 15 * 60_000;
const ERRORS_BEFORE_PAUSE = 3;

export type ClassFeed = "work" | "materials" | "announcements";
export type WatchedAccount = { accountId: string; userId: string; courseId: string; teacher: boolean; scopes: readonly string[] };
export type ClassCheck = {
  feeds: Partial<Record<ClassFeed, string>>;
  problem?: "rate_limited" | "denied" | "no_grant" | "error";
  retryAfterMs?: number;
};
export type ClassWatchDeps = {
  listWatched: (nowMs: number) => Promise<WatchedAccount[]>;
  check: (account: WatchedAccount) => Promise<ClassCheck>;
  /** Makes waiting accounts due now if their last sync began before `beforeMs`. */
  markDue: (accountIds: string[], beforeMs: number, nowMs: number) => Promise<void>;
  now?: () => number;
  log?: (entry: Record<string, unknown>) => void;
};
export type ClassWatchTick = { paused?: true; failed?: true; classes: number; checked: number; changed: number };

type ClassState = { checkerId: string; feeds: Partial<Record<ClassFeed, string>> };
type PendingChange = { changedAt: number; attempts: number };

export class ClassWatcher {
  private deps: ClassWatchDeps;
  private now: () => number;
  private log: (entry: Record<string, unknown>) => void;
  private classes = new Map<string, ClassState>();
  private pending = new Map<string, PendingChange>();
  /** When an account may check a class again, by "course:account". */
  private cooldowns = new Map<string, number>();
  private pausedUntil = 0;
  private pauses = 0;
  private errors = 0;
  private cursor = 0;

  constructor(deps: ClassWatchDeps) {
    this.deps = deps;
    this.now = deps.now ?? Date.now;
    this.log = deps.log ?? ((entry) => console.log(JSON.stringify(entry)));
  }

  async tick(): Promise<ClassWatchTick> {
    const startedAt = this.now();
    let watched: WatchedAccount[];
    try {
      watched = await this.deps.listWatched(startedAt);
    } catch {
      this.log({ event: "class_watch_list_failed" });
      return { failed: true, classes: 0, checked: 0, changed: 0 };
    }

    const byClass = new Map<string, WatchedAccount[]>();
    for (const account of watched) byClass.set(account.courseId, [...(byClass.get(account.courseId) ?? []), account]);
    this.forget(byClass, startedAt);
    // Finish earlier changes even while Google checks are paused: this only touches the database.
    for (const courseId of [...this.pending.keys()]) await this.makeDue(courseId, byClass.get(courseId) ?? []);
    if (startedAt < this.pausedUntil) return { paused: true, classes: byClass.size, checked: 0, changed: 0 };

    const queue = this.nextClasses([...byClass.keys()].sort());
    let checked = 0, changed = 0, stopped = false;
    const lane = async () => {
      for (let courseId = queue.shift(); courseId !== undefined && !stopped; courseId = queue.shift()) {
        const accounts = byClass.get(courseId)!;
        const checker = this.checkerFor(courseId, accounts);
        if (!checker) continue;
        checked += 1;
        const result = await this.deps.check(checker).catch((): ClassCheck => ({ feeds: {}, problem: "error" }));
        if (this.handleProblem(courseId, checker, result)) stopped = true;
        const feeds = this.compare(courseId, checker, result.feeds);
        if (!feeds.length) continue;
        changed += 1;
        this.log({ event: "class_watch_changed", feeds, watching: accounts.length });
        this.pending.set(courseId, { changedAt: this.now(), attempts: 0 });
        await this.makeDue(courseId, accounts);
      }
    };
    await Promise.all(Array.from({ length: MAX_CONCURRENT_CHECKS }, lane));
    return { classes: byClass.size, checked, changed };
  }

  /** Drops what is no longer watched, so memory stays small and a reopened class starts from a fresh baseline. */
  private forget(byClass: Map<string, WatchedAccount[]>, nowMs: number) {
    for (const courseId of this.classes.keys()) if (!byClass.has(courseId)) this.classes.delete(courseId);
    for (const courseId of this.pending.keys()) if (!byClass.has(courseId)) this.pending.delete(courseId);
    for (const [key, until] of this.cooldowns) if (until <= nowMs) this.cooldowns.delete(key);
  }

  /** At most MAX_CLASSES_PER_TICK classes, taking turns when there are more. */
  private nextClasses(ids: string[]): string[] {
    if (ids.length <= MAX_CLASSES_PER_TICK) return ids;
    const start = this.cursor % ids.length;
    this.cursor = start + MAX_CLASSES_PER_TICK;
    return [...ids.slice(start), ...ids.slice(0, start)].slice(0, MAX_CLASSES_PER_TICK);
  }

  /** Keeps the same checker while it works. Otherwise it prefers a teacher, who can see every post. */
  private checkerFor(courseId: string, accounts: WatchedAccount[]): WatchedAccount | undefined {
    const available = accounts.filter((account) => (this.cooldowns.get(`${courseId}:${account.accountId}`) ?? 0) <= this.now());
    const current = this.classes.get(courseId)?.checkerId;
    return available.find((account) => account.accountId === current)
      ?? available.sort((a, b) => Number(b.teacher) - Number(a.teacher) || b.scopes.length - a.scopes.length || a.accountId.localeCompare(b.accountId))[0];
  }

  /** Records a problem. Returns true when every check must stop for now. */
  private handleProblem(courseId: string, checker: WatchedAccount, result: ClassCheck): boolean {
    if (result.problem === "rate_limited") {
      this.pause(result.retryAfterMs, "rate_limited");
      return true;
    }
    if (result.problem === "error") {
      this.errors += 1;
      if (this.errors < ERRORS_BEFORE_PAUSE) return false;
      this.pause(undefined, "errors");
      return true;
    }
    if (result.problem) {
      this.cooldowns.set(`${courseId}:${checker.accountId}`, this.now() + (result.problem === "denied" ? DENIED_COOLDOWN_MS : NO_GRANT_COOLDOWN_MS));
      return false;
    }
    this.errors = 0;
    // Checks that were already running when a pause began must not cancel it.
    if (this.now() >= this.pausedUntil) this.pauses = 0;
    return false;
  }

  private pause(retryAfterMs: number | undefined, reason: string) {
    this.errors = 0;
    if (this.now() < this.pausedUntil) return;
    const backoff = Math.min(MAX_PAUSE_MS, MIN_PAUSE_MS * 2 ** Math.min(this.pauses, 4));
    const waitMs = Math.min(MAX_PAUSE_MS, Math.max(backoff, retryAfterMs ?? 0));
    this.pauses += 1;
    this.pausedUntil = this.now() + waitMs;
    this.log({ event: "class_watch_paused", reason, seconds: Math.round(waitMs / 1000) });
  }

  /** Feeds that differ from this checker's last look. First looks, unreadable feeds and new checkers are never changes. */
  private compare(courseId: string, checker: WatchedAccount, feeds: ClassCheck["feeds"]): ClassFeed[] {
    const entries = Object.entries(feeds) as [ClassFeed, string][];
    if (!entries.length) return [];
    const known = this.classes.get(courseId);
    // Two people can see different posts, so one person's view is never compared with another's.
    const before = known?.checkerId === checker.accountId ? known.feeds : {};
    this.classes.set(courseId, { checkerId: checker.accountId, feeds: { ...before, ...feeds } });
    return entries.filter(([feed, signature]) => before[feed] !== undefined && before[feed] !== signature).map(([feed]) => feed);
  }

  private async makeDue(courseId: string, accounts: WatchedAccount[]) {
    const change = this.pending.get(courseId);
    if (!change) return;
    change.attempts += 1;
    if (change.attempts >= MAX_DUE_ATTEMPTS) this.pending.delete(courseId);
    const nowMs = this.now();
    await this.deps.markDue([...new Set(accounts.map((account) => account.accountId))], Math.min(change.changedAt, nowMs - MIN_ACCOUNT_GAP_MS), nowMs)
      .catch(() => this.log({ event: "class_watch_due_failed" }));
  }
}
