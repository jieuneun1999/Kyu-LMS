"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { SoftCloudSyncIcon } from "@/components/atoms";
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

export function compactSyncedLabel(iso: string | null, now: Date) {
  if (!iso) return "Sync";
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return "Sync";
  const minutes = Math.max(0, Math.round((now.getTime() - parsed) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// Same control on Home, mobile header, and in the sidebar; Settings keeps the per-provider detail.
export function WorkspaceSyncChip({ variant = "hero" }: { variant?: "hero" | "sidebar" | "header" }) {
  const student = useStudent();
  const now = useStudentNow();
  const { phase, lastSyncedAt, message, load, sync } = useWorkspaceSync();
  useEffect(() => { void load(student.id); }, [load, student.id]);

  const isSyncing = phase === "syncing";
  const isChecking = phase === "checking";
  const attention = phase === "attention";

  if (variant === "header") {
    if (phase === "none") {
      return (
        <Link
          href="/settings?tab=account-connections"
          aria-label="Connect classes in Settings"
          title="Connect your classes in Settings"
          className="inline-flex min-h-[40px] min-w-0 items-center gap-1.5 rounded-lg border-0 bg-transparent px-1.5 text-xs font-medium text-textSecondary transition-colors hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <SoftCloudSyncIcon aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
          <span className="truncate">Sync</span>
        </Link>
      );
    }

    const compactLabel = isChecking
      ? "Sync"
      : isSyncing
        ? "Syncing…"
        : attention
          ? "Attention"
          : compactSyncedLabel(lastSyncedAt, now);

    const ariaLabel = isChecking
      ? "Checking class sync status"
      : isSyncing
        ? "Syncing courses and coursework"
        : attention
          ? `${message ?? "Sync needs attention"}. Sync now`
          : `${syncedLabel(lastSyncedAt, now)}. Sync now`;

    return (
      <button
        type="button"
        disabled={isSyncing || isChecking}
        onClick={() => void sync(student.id)}
        aria-label={ariaLabel}
        title={isSyncing ? "Syncing courses and coursework" : attention ? (message ?? "Try syncing again") : `${syncedLabel(lastSyncedAt, now)} — Sync now`}
        className={cn(
          "inline-flex min-h-[40px] min-w-0 items-center gap-1.5 rounded-lg border-0 bg-transparent px-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait",
          attention ? "text-warning hover:text-warning/80" : "text-textSecondary hover:text-textPrimary"
        )}
      >
        <SoftCloudSyncIcon
          aria-hidden="true"
          spinning={isSyncing}
          className={cn("h-[18px] w-[18px] shrink-0", isSyncing && "text-primary")}
        />
        <span className="truncate" aria-live="polite">{compactLabel}</span>
      </button>
    );
  }

  const hero = variant === "hero";
  const shape = hero
    ? "min-h-[32px] rounded-full bg-hero-chip px-3 text-xs font-semibold text-hero-text"
    : "min-h-[36px] w-full justify-center rounded-xl bg-sidebar-btn px-3 text-xs font-semibold text-sidebar-btn-text hover:bg-primary-hover";

  if (phase === "none") {
    return <Link href="/settings?tab=account-connections" className={cn("inline-flex items-center gap-1.5 transition-colors", shape)}>Connect your classes</Link>;
  }
  const label = isChecking ? "Checking sync…" : isSyncing ? "Syncing courses…" : attention ? (message ?? "Sync needs attention") : syncedLabel(lastSyncedAt, now);
  return (
    <span className={cn("inline-flex items-center gap-1", !hero && "w-full")}>
      <button type="button" disabled={isSyncing || isChecking} onClick={() => void sync(student.id)}
        title={attention ? "Try syncing again" : "Sync courses and coursework now"}
        className={cn("inline-flex min-w-0 items-center gap-1.5 transition-colors disabled:cursor-wait", shape, hero && "hover:bg-hero-chip/80")}>
        {attention
          ? <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" />
          : <RefreshCw aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0", isSyncing && "animate-spin motion-reduce:animate-none")} />}
        <span className="truncate" aria-live="polite">{label}</span>
        <span className="sr-only">{isSyncing ? "" : ". Sync now"}</span>
      </button>
      {attention && hero && (
        <Link href="/settings?tab=account-connections" className="shrink-0 rounded-full px-2 py-1 text-xs font-semibold text-hero-text underline-offset-2 hover:underline">Fix</Link>
      )}
    </span>
  );
}
