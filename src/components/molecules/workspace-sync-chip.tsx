"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { useStudent, useStudentNow } from "@/components/auth/student-provider";
import { cn } from "@/lib/utils";
import { useWorkspaceSync } from "@/stores/workspace-sync-store";

const clock = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric" });

export function syncedLabel(iso: string | null, now: Date) {
  if (!iso) return "Not synced yet";
  const minutes = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60000));
  if (minutes < 1) return "Synced just now";
  if (minutes < 60) return "Synced " + minutes + " min ago";
  if (minutes < 24 * 60) return "Synced " + Math.round(minutes / 60) + " h ago";
  return "Synced " + clock.format(new Date(iso));
}

// Same control on Home and in the sidebar; Settings keeps the per-provider detail.
export function WorkspaceSyncChip({ variant }: { variant: "hero" | "sidebar" }) {
  const student = useStudent();
  const now = useStudentNow();
  const { phase, lastSyncedAt, message, load, sync } = useWorkspaceSync();
  useEffect(() => { void load(student.id); }, [load, student.id]);

  const hero = variant === "hero";
  const shape = hero
    ? "min-h-[32px] rounded-full bg-hero-chip px-3 text-xs font-semibold text-hero-text"
    : "min-h-[36px] w-full justify-center rounded-xl bg-sidebar-btn px-3 text-xs font-semibold text-sidebar-btn-text hover:bg-primary-hover";

  if (phase === "none") {
    return <Link href="/settings?tab=account-connections" className={cn("inline-flex items-center gap-1.5 transition-colors", shape)}>Connect your classes</Link>;
  }
  const syncing = phase === "syncing";
  const attention = phase === "attention";
  const label = phase === "checking" ? "Checking sync…" : syncing ? "Syncing courses…" : attention ? (message ?? "Sync needs attention") : syncedLabel(lastSyncedAt, now);
  return (
    <span className={cn("inline-flex items-center gap-1", !hero && "w-full")}>
      <button type="button" disabled={syncing || phase === "checking"} onClick={() => void sync(student.id)}
        title={attention ? "Try syncing again" : "Sync courses and coursework now"}
        className={cn("inline-flex min-w-0 items-center gap-1.5 transition-colors disabled:cursor-wait", shape, hero && "hover:bg-hero-chip/80")}>
        {attention
          ? <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" />
          : <RefreshCw aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0", syncing && "animate-spin motion-reduce:animate-none")} />}
        <span className="truncate" aria-live="polite">{label}</span>
        <span className="sr-only">{syncing ? "" : ". Sync now"}</span>
      </button>
      {attention && hero && (
        <Link href="/settings?tab=account-connections" className="shrink-0 rounded-full px-2 py-1 text-xs font-semibold text-hero-text underline-offset-2 hover:underline">Fix</Link>
      )}
    </span>
  );
}
