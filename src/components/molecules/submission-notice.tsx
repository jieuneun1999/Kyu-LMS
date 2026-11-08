import { cn } from "@/lib/utils";
import { SoftAlertCircleIcon, SoftExternalLinkIcon } from "@/components/atoms";
import type { SubmissionCapabilityReason } from "@/features/submissions/types";

interface SubmissionNoticeProps {
  reason: SubmissionCapabilityReason;
  providerName: string;
  originalLmsUrl?: string | null;
  className?: string;
}

const REASON_MESSAGES: Record<SubmissionCapabilityReason, string> = {
  available: "Direct submission is available for this assignment.",
  not_connected: "Connect your LMS account to enable direct submission.",
  needs_admin_consent:
    "Direct submission requires QCU Microsoft Entra administrator approval for assignment scopes.",
  needs_addon_attachment:
    "This coursework does not have the QCU Academic Hub Add-on attached by the instructor.",
  not_eligible:
    "This assignment wasn't created through Kyu, so Google only allows turning it in from Classroom.",
  wrong_account: "Your connected account does not match the enrolled student.",
  not_assigned: "This assignment is not assigned to your account.",
  closed: "This assignment is closed for submissions in the provider LMS.",
  unsupported_type: "This coursework type does not support direct API turn-in.",
  unsupported: "Direct submission is not supported for this provider.",
  unknown: "Submission capability could not be determined at this time.",
};

export function SubmissionNotice({
  reason,
  providerName,
  originalLmsUrl,
  className,
}: SubmissionNoticeProps) {
  if (reason === "available") return null;

  return (
    <div
      className={cn(
        "rounded-lg border border-hairline bg-canvas p-3.5 text-xs text-muted",
        className
      )}
    >
      <div className="flex items-start gap-2.5">
        <SoftAlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="leading-relaxed">{REASON_MESSAGES[reason]}</p>
          {originalLmsUrl && (
            <div>
              <a
                href={originalLmsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#265dad] transition-colors hover:underline"
              >
                <span>Open in {providerName}</span>
                <SoftExternalLinkIcon className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
