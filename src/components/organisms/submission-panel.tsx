"use client";

import { cn } from "@/lib/utils";
import { SubmissionNotice } from "@/components/molecules/submission-notice";
import type { AcademicItem } from "@/features/academic-items/types";
import type { SubmissionCapability } from "@/features/submissions/types";
import { m1Capability, unverifiedPresentation } from "@/features/submissions/safety";
import { SoftExternalLinkIcon } from "@/components/atoms";

interface SubmissionPanelProps {
  item: AcademicItem;
  capability?: SubmissionCapability;
  className?: string;
}

export function SubmissionPanel({ item, capability, className }: SubmissionPanelProps) {
  const safeCapability = m1Capability(capability);
  const presentation = unverifiedPresentation({ mode: "demo", stage: "unsupported" });
  const providerName = item.source === "google_classroom" ? "Google Classroom"
    : item.source === "microsoft_teams" ? "Microsoft Teams" : "Original LMS";
  return (
    <div className={cn("rounded-2xl border border-hairline bg-surface p-5 text-ink space-y-4 shadow-2xs", className)}>
      <div className="flex items-center justify-between border-b border-hairline/60 pb-3">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">LMS submission</h3>
          <p className="mt-0.5 text-xs text-faint">Demo coursework · Provider submission is unavailable in M1</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md bg-canvas px-2 py-0.5 text-xs font-medium text-muted">Unknown</span>
      </div>
      <div className="space-y-3">
        <SubmissionNotice reason={safeCapability.reason} providerName={providerName} originalLmsUrl={safeCapability.originalLmsUrl} />
        <p className="text-[11px] text-muted">{presentation.label}</p>
        {safeCapability.originalLmsUrl && (
          <div className="pt-2">
            <a href={safeCapability.originalLmsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-hairline bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas hover:border-muted">
              <span>Open in {providerName}</span><SoftExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
