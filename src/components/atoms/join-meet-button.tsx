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
  ariaLabel?: string;
  meetUrl: string | null;
  hasFixtureMeetLink: boolean;
  disabledReasonId?: string;
  onFixtureJoin?: () => void;
  className?: string;
}

export function JoinMeetButton({
  label,
  ariaLabel,
  meetUrl,
  hasFixtureMeetLink,
  disabledReasonId,
  onFixtureJoin,
  className,
}: JoinMeetButtonProps) {
  const verifiedUrl = safeMeetUrl(meetUrl);
  const baseClass =
    "inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring";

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
        <SoftVideoIcon className="h-3.5 w-3.5" />
        <span>{label}</span>
        <SoftExternalLinkIcon className="h-3 w-3" />
      </a>
    );
  }

  if (hasFixtureMeetLink) {
    return (
      <button
        type="button"
        onClick={onFixtureJoin}
        aria-label={ariaLabel ?? `${label} (design fixture — opens in a new tab when live)`}
        className={cn(
          baseClass,
          "bg-primary text-primary-text shadow-2xs hover:bg-primary-hover active:scale-[0.98] cursor-pointer",
          className
        )}
      >
        <SoftVideoIcon className="h-3.5 w-3.5" />
        <span>{label}</span>
        <SoftExternalLinkIcon className="h-3 w-3" />
      </button>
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
      <SoftVideoOffIcon className="h-3.5 w-3.5" />
      <span>Join unavailable</span>
    </button>
  );
}
