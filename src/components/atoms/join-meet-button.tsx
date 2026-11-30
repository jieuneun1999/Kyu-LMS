"use client";

import {
  SoftExternalLinkIcon,
  SoftVideoIcon,
  SoftVideoOffIcon,
} from "@/components/atoms/soft-icons";
import { safeMeetUrl } from "@/features/lectures/meet-link";
import { cn } from "@/lib/utils";

interface JoinMeetButtonProps {
  label: string;
  compactLabel?: string;
  ariaLabel?: string;
  meetUrl: string | null;
  disabledReasonId?: string;
  className?: string;
  labelSwitchClassName?: string;
}

export function JoinMeetButton({
  label,
  compactLabel,
  ariaLabel,
  meetUrl,
  disabledReasonId,
  className,
  labelSwitchClassName = "@[294px]/card",
}: JoinMeetButtonProps) {
  const verifiedUrl = safeMeetUrl(meetUrl);
  const baseClass =
    "inline-flex min-h-[44px] sm:min-h-[34px] max-w-full min-w-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring";

  const textNode = compactLabel ? (
    <>
      <span className={`${labelSwitchClassName}:hidden`}>{compactLabel}</span>
      <span className={`hidden ${labelSwitchClassName}:inline`}>{label}</span>
    </>
  ) : (
    <span>{label}</span>
  );

  if (verifiedUrl) {
    return (
      <a
        href={verifiedUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel ?? `${label} (opens in a new tab)`}
        className={cn(
          baseClass,
          "bg-primary text-primary-text shadow-2xs hover:bg-primary-hover active:scale-[0.98]",
          className
        )}
      >
        <SoftVideoIcon className="h-3.5 w-3.5 shrink-0" />
        {textNode}
        <SoftExternalLinkIcon className="h-3 w-3 shrink-0" />
      </a>
    );
  }

  return (
    <button
      type="button"
      disabled
      aria-describedby={disabledReasonId}
      className={cn(
        baseClass,
        "border border-border/80 bg-surface text-textPrimary opacity-50 cursor-not-allowed shadow-2xs",
        className
      )}
    >
      <SoftVideoOffIcon className="h-3.5 w-3.5 shrink-0" />
      <span>Join unavailable</span>
    </button>
  );
}
