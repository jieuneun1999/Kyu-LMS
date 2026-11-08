import { cn } from "@/lib/utils";

type PersonalStatusType = "todo" | "done";

interface PersonalStatusProps {
  status: PersonalStatusType;
  className?: string;
}

const STATUS_CONFIG: Record<PersonalStatusType, { label: string; classes: string }> = {
  todo: {
    label: "To do",
    classes: "bg-canvas text-muted border border-hairline",
  },
  done: {
    label: "Done",
    classes: "bg-success-bg text-success",
  },
};

export function PersonalStatus({ status, className }: PersonalStatusProps) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        config.classes,
        className,
      )}
    >
      {config.label}
    </span>
  );
}
