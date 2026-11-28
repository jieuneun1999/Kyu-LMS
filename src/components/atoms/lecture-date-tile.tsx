import { CalendarLeaf } from "./calendar-leaf";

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
    <CalendarLeaf
      topLabel={monthLabel}
      dayLabel={dayLabel}
      size="sm"
      tone={upcoming ? "accent" : "neutral"}
      className={className}
    />
  );
}
