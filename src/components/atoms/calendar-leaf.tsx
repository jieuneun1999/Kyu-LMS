import { cn } from "@/lib/utils";

interface CalendarLeafProps {
  topLabel: string;
  dayLabel: string;
  size?: "xs" | "sm" | "md";
  tone?: "accent" | "neutral";
  ariaLabel?: string;
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<CalendarLeafProps["size"]>,
  { root: string; head: string; headText: string; dayText: string }
> = {
  xs: {
    root: "w-9 h-9 rounded-lg",
    head: "h-[36%]",
    headText: "text-[8px] tracking-wider",
    dayText: "text-xs",
  },
  sm: {
    root: "w-11 h-11 rounded-xl",
    head: "h-[34%]",
    headText: "text-[9px] tracking-wider",
    dayText: "text-[15px]",
  },
  md: {
    root: "w-11 h-11 sm:w-12 sm:h-12 rounded-xl shadow-md shadow-slate-200/70 dark:shadow-black/40",
    head: "h-[34%]",
    headText: "text-[9px] sm:text-[10px] tracking-wider",
    dayText: "text-base sm:text-lg",
  },
};

/**
 * Shared tear-off calendar leaf badge matching Kyu's signature two-tone calendar design.
 */
export function CalendarLeaf({
  topLabel,
  dayLabel,
  size = "sm",
  tone = "accent",
  ariaLabel,
  className,
}: CalendarLeafProps) {
  const layout = SIZE_CLASSES[size];

  return (
    <div
      className={cn(
        "relative flex shrink-0 flex-col overflow-hidden border border-border bg-badge-body shadow-2xs select-none transition-colors duration-300",
        layout.root,
        className
      )}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
    >
      <div
        className={cn(
          "flex items-center justify-center transition-colors duration-300",
          layout.head,
          tone === "accent"
            ? "bg-badge-head text-badge-head-text"
            : "border-b border-border/70 bg-segment text-textTertiary"
        )}
      >
        <span className={cn("font-mono font-black uppercase leading-none", layout.headText)}>
          {topLabel}
        </span>
      </div>
      <div className="flex flex-1 items-center justify-center bg-badge-body transition-colors duration-300">
        <span className={cn("font-black leading-none tracking-tight text-textPrimary tabular-nums", layout.dayText)}>
          {dayLabel}
        </span>
      </div>
    </div>
  );
}
