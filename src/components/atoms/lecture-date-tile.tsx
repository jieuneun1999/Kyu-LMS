import { cn } from "@/lib/utils";

interface LectureDateTileProps {
  monthLabel: string;
  dayLabel: string;
  upcoming?: boolean;
  className?: string;
}

export function LectureDateTile({
  monthLabel,
  dayLabel,
  upcoming = false,
  className,
}: LectureDateTileProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border leading-[1.05] shadow-2xs",
        upcoming
          ? "border-info-border bg-today-band"
          : "border-border bg-surface",
        className
      )}
    >
      <span
        className={cn(
          "text-[9px] font-bold tracking-[0.08em] uppercase",
          upcoming ? "text-link" : "text-textTertiary"
        )}
      >
        {monthLabel}
      </span>
      <span className="text-base font-extrabold text-textPrimary">{dayLabel}</span>
    </div>
  );
}
