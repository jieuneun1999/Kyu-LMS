import type { LectureTag } from "@/features/lectures/types";
import { cn } from "@/lib/utils";

const TONE_CLASSES: Record<LectureTag["tone"], string> = {
  neutral: "bg-button-secondary text-textSecondary border-border/60",
  info: "bg-info-bg text-info border-info-border",
  success: "bg-success-bg text-success border-success-border font-bold",
  warning: "bg-warning-bg text-warning border-warning-border",
};

interface LecturePillProps {
  label: string;
  tone?: LectureTag["tone"];
  dot?: boolean;
  className?: string;
}

export function LecturePill({
  label,
  tone = "neutral",
  dot = false,
  className,
}: LecturePillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-current"
        />
      )}
      <span>{label}</span>
    </span>
  );
}
