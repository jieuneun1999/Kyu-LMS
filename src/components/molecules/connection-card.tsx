"use client";

import { cn } from "@/lib/utils";
import { ProviderBadge } from "@/components/atoms/provider-badge";
import { SyncFreshness } from "@/components/atoms/sync-freshness";
import type { ConnectedAccount } from "@/features/connections/types";
import {
  SoftCheckCircleIcon,
  SoftAlertCircleIcon,
  SoftCloseIcon,
  SoftShieldCheckIcon,
} from "@/components/atoms";

interface ConnectionCardProps {
  account: ConnectedAccount;
  className?: string;
}

const STATUS_CONFIG = {
  connected: { icon: SoftCheckCircleIcon, label: "Connected", color: "text-emerald-600" },
  read_only: { icon: SoftCheckCircleIcon, label: "Read only", color: "text-muted" },
  submission_enabled: {
    icon: SoftCheckCircleIcon,
    label: "Submission enabled (eligible items)",
    color: "text-emerald-600",
  },
  requires_admin_consent: {
    icon: SoftShieldCheckIcon,
    label: "Requires organization approval",
    color: "text-amber-600",
  },
  not_connected: { icon: SoftCloseIcon, label: "Not connected", color: "text-slate-400" },
  connection_error: {
    icon: SoftAlertCircleIcon,
    label: "Connection error",
    color: "text-rose-600",
  },
} as const;

export function ConnectionCard({ account, className }: ConnectionCardProps) {
  const config = STATUS_CONFIG[account.status];
  const StatusIcon = config.icon;

  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200/70 bg-white p-5 transition-all shadow-2xs",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <ProviderBadge
            provider={account.provider}
            className="text-sm font-semibold text-ink"
          />
          <p className="mt-1 text-xs text-muted">{account.email}</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-1.5">
        <StatusIcon className={cn("h-3.5 w-3.5", config.color)} />
        <span className={cn("text-xs font-medium", config.color)}>
          {config.label}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-hairline/60 pt-2.5">
        <SyncFreshness
          lastSyncedAt={account.lastSyncedAt}
          isDemo={account.isDemo}
        />
        {account.scopes.length > 0 && (
          <>
            <span className="text-hairline">·</span>
            <span className="text-[11px] text-faint">
              Scopes: {account.scopes.join(", ")}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
