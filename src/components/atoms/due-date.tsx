import { cn } from "@/lib/utils";
import { format, isPast, isToday, isTomorrow } from "date-fns";

interface DueDateProps {
  date: Date;
  variant?: "relative" | "absolute";
  referenceDate?: Date;
  className?: string;
}

function getRelativeDisplay(date: Date): { text: string; classes: string } {
  if (isToday(date)) {
    return { text: "Due today", classes: "text-warning font-medium" };
  }
  if (isTomorrow(date)) {
    return { text: "Due tomorrow", classes: "text-muted" };
  }
  if (isPast(date)) {
    return { text: "Overdue", classes: "text-danger font-medium" };
  }
  return { text: format(date, "MMM d"), classes: "text-muted" };
}

export function DueDate({
  date,
  variant = "relative",
  referenceDate: _referenceDate,
  className,
}: DueDateProps) {
  if (variant === "absolute") {
    return (
      <time
        dateTime={date.toISOString()}
        className={cn("text-xs tabular-nums text-muted", className)}
      >
        {format(date, "MMM d, yyyy")}
      </time>
    );
  }

  const { text, classes } = getRelativeDisplay(date);

  return (
    <time
      dateTime={date.toISOString()}
      className={cn("text-xs tabular-nums", classes, className)}
    >
      {text}
    </time>
  );
}
