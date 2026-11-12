// Formatting shared by teacher and student pages (Asia/Manila, matching the demo locale).
const TZ = "Asia/Manila";

export const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" }).format(new Date(iso));
export const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
export const fmtToday = () =>
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" }).format(new Date());

/** Relative due label + class from the prototype (rel-late / rel-soon / rel-ok). */
export function dueRel(iso: string): { text: string; cls: string } {
  const ms = new Date(iso).getTime() - Date.now();
  const days = Math.round(ms / 86_400_000);
  if (ms < 0) return { text: days === 0 ? "Due today (passed)" : `${Math.abs(days)}d overdue`, cls: "rel-late" };
  if (ms < 86_400_000) return { text: "Due within 24h", cls: "rel-soon" };
  if (days <= 3) return { text: `Due in ${days}d`, cls: "rel-soon" };
  return { text: `Due in ${days}d`, cls: "rel-ok" };
}

export const LABEL: Record<string, string> = {
  draft: "Draft", published: "Published", archived: "Archived", assigned: "Assigned", missing: "Missing",
  turned_in: "Turned in", returned: "Returned", active: "Active", removed: "Removed",
};
const BADGE: Record<string, string> = {
  draft: "b-muted", published: "b-brand", archived: "b-neutral", assigned: "b-neutral", missing: "b-err",
  turned_in: "b-ok", returned: "b-ok", active: "b-ok", removed: "b-muted",
};
export const badge = (state: string) => `badge ${BADGE[state] ?? "b-neutral"}`;

export const fmtBytes = (n: number | null) =>
  n === null ? "—" : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;

export const fileTag = (name: string | null, category?: string) =>
  (category === "link" ? "LINK" : (name?.split(".").pop() ?? category ?? "FILE")).slice(0, 4).toUpperCase();
