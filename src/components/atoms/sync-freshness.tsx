import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

interface SyncFreshnessProps {
  lastSyncedAt?: Date;
  className?: string;
}

export function SyncFreshness({
  lastSyncedAt,
  className,
}: SyncFreshnessProps) {
  let text: string;

  if (lastSyncedAt) {
    text = `Last synced ${formatDistanceToNow(lastSyncedAt, { addSuffix: true })}`;
  } else {
    text = "Not synced";
  }

  return (
    <span className={cn("text-[11px] text-faint", className)}>{text}</span>
  );
}
