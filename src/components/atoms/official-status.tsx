import { cn } from "@/lib/utils";
import { format } from "date-fns";

type OfficialStatusType = "not_submitted" | "submitted" | "returned" | "unknown";

interface OfficialStatusProps {
  status: OfficialStatusType;
  verifiedAt?: Date;
  className?: string;
}

interface StatusConfig {
  label: string;
  dotClass: string;
  badgeClasses: string;
}

function getStatusConfig(
  status: OfficialStatusType,
  verifiedAt?: Date,
): StatusConfig {
  switch (status) {
    case "not_submitted":
      return {
        label: "Not submitted",
        dotClass: "bg-muted",
        badgeClasses: "text-muted bg-canvas border border-hairline",
      };
    case "submitted":
      if (verifiedAt) {
        return {
          label: "Submitted",
          dotClass: "bg-success",
          badgeClasses: "text-success bg-success-bg",
        };
      }
      return {
        label: "Verifying...",
        dotClass: "bg-warning",
        badgeClasses: "text-warning bg-warning-bg",
      };
    case "returned":
      return {
        label: "Returned",
        dotClass: "bg-returned",
        badgeClasses: "text-returned bg-returned-bg",
      };
    case "unknown":
      return {
        label: "Unknown",
        dotClass: "bg-faint",
        badgeClasses: "text-faint bg-canvas border border-hairline",
      };
  }
}

export function OfficialStatus({
  status,
  verifiedAt,
  className,
}: OfficialStatusProps) {
  const config = getStatusConfig(status, verifiedAt);

  return (
    <span className={cn("inline-flex flex-col", className)}>
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium",
          config.badgeClasses,
        )}
      >
        <span
          className={cn("size-1.5 shrink-0 rounded-full", config.dotClass)}
          aria-hidden="true"
        />
        {config.label}
      </span>
      {status === "submitted" && verifiedAt && (
        <span className="text-[11px] text-faint px-2">
          {format(verifiedAt, "MMM d, h:mm a")}
        </span>
      )}
    </span>
  );
}
