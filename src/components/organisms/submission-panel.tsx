"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { AttachmentRow } from "@/components/molecules/attachment-row";
import { SubmissionNotice } from "@/components/molecules/submission-notice";
import type { AcademicItem } from "@/features/academic-items/types";
import type {
  SubmissionCapability,
  AttachedFile,
  TransferStage,
} from "@/features/submissions/types";
import {
  SoftUploadCloudIcon,
  SoftCheckCircleIcon,
  SoftAlertTriangleIcon,
  SoftExternalLinkIcon,
  SoftShieldCheckIcon,
} from "@/components/atoms";
import { format } from "date-fns";

interface SubmissionPanelProps {
  item: AcademicItem;
  capability?: SubmissionCapability;
  className?: string;
}

export function SubmissionPanel({
  item,
  capability,
  className,
}: SubmissionPanelProps) {
  const [files, setFiles] = useState<AttachedFile[]>([
    {
      id: "f1",
      name: `${item.courseCode}_Submission_Report.pdf`,
      size: 1420000,
      mimeType: "application/pdf",
      state: "ready",
    },
  ]);
  const [stage, setStage] = useState<TransferStage>("idle");
  const [showConfirm, setShowConfirm] = useState(false);
  const [verifiedReceipt, setVerifiedReceipt] = useState<{
    id: string;
    timestamp: Date;
  } | null>(null);

  const providerName =
    item.source === "google_classroom"
      ? "Google Classroom"
      : item.source === "microsoft_teams"
      ? "Microsoft Teams"
      : "Original LMS";

  const isEligible = capability?.canSubmit ?? false;

  const handleFileDrop = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const newFile: AttachedFile = {
        id: `file-${Date.now()}`,
        name: file.name,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
        state: "ready",
      };
      setFiles((prev) => [...prev, newFile]);
    }
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleStartSubmit = () => {
    setShowConfirm(true);
  };

  const handleConfirmSubmit = () => {
    setShowConfirm(false);
    setStage("uploading");

    // Simulate multi-stage submission pipeline
    setTimeout(() => {
      setStage("attaching");
      setTimeout(() => {
        setStage("submitting");
        setTimeout(() => {
          setStage("verification_pending");
          setTimeout(() => {
            setStage("verified_submitted");
            setVerifiedReceipt({
              id: `REC-${Math.random().toString(36).substring(2, 9).toUpperCase()}`,
              timestamp: new Date(),
            });
          }, 800);
        }, 800);
      }, 800);
    }, 800);
  };

  return (
    <div
      className={cn(
        "rounded-2xl border border-hairline bg-surface p-5 text-ink space-y-4 shadow-2xs",
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-hairline/60 pb-3">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Official LMS Submission Engine
          </h3>
          <p className="mt-0.5 text-xs text-faint">
            Direct submission via official {providerName} APIs
          </p>
        </div>

        {verifiedReceipt ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-success-bg px-2 py-0.5 text-xs font-medium text-success">
            <SoftCheckCircleIcon className="h-3.5 w-3.5" />
            Verified Submitted
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-md bg-canvas px-2 py-0.5 text-xs font-medium text-muted">
            ● Not submitted
          </span>
        )}
      </div>

      {/* Case 1: Verified Submitted Receipt */}
      {verifiedReceipt && (
        <div className="rounded-lg border border-success/30 bg-success-bg/40 p-4 space-y-2">
          <div className="flex items-center gap-2 text-success">
            <SoftShieldCheckIcon className="h-5 w-5" />
            <h4 className="text-xs font-semibold">
              Officially Turned In to {providerName}
            </h4>
          </div>
          <p className="text-xs text-ink/80 leading-relaxed">
            Your assignment and attached files were verified by the {providerName}{" "}
            API. The university record now reflects status:{" "}
            <strong>TURNED_IN / SUBMITTED</strong>.
          </p>
          <div className="pt-2 text-[11px] text-muted flex flex-wrap items-center gap-3">
            <span>Reference ID: {verifiedReceipt.id}</span>
            <span>·</span>
            <span>
              Verified on {format(verifiedReceipt.timestamp, "MMM d, yyyy h:mm:ss a")}
            </span>
            {capability?.originalLmsUrl && (
              <>
                <span>·</span>
                <a
                  href={capability.originalLmsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#265dad] inline-flex items-center gap-0.5 hover:underline"
                >
                  View in {providerName} <SoftExternalLinkIcon className="h-2.5 w-2.5" />
                </a>
              </>
            )}
          </div>
        </div>
      )}

      {/* Case 2: In Flight Transfer Stage */}
      {stage !== "idle" && stage !== "verified_submitted" && (
        <div className="rounded-lg border border-campus-blue/20 bg-blue-subtle/50 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-campus-blue">
              {stage === "uploading" && "Uploading files to cloud storage..."}
              {stage === "attaching" && "Associating attachments with assignment..."}
              {stage === "submitting" && `Submitting to ${providerName}...`}
              {stage === "verification_pending" &&
                "Verifying authoritative state from LMS..."}
            </span>
            <span className="text-[11px] text-muted">Please do not navigate away</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-hairline">
            <div
              className="h-full bg-campus-blue transition-all duration-500 animate-pulse"
              style={{
                width:
                  stage === "uploading"
                    ? "25%"
                    : stage === "attaching"
                    ? "50%"
                    : stage === "submitting"
                    ? "75%"
                    : "95%",
              }}
            />
          </div>
        </div>
      )}

      {/* Case 3: Ineligible Notice / Fallback */}
      {!isEligible && capability && !verifiedReceipt && (
        <div className="space-y-3">
          <SubmissionNotice
            reason={capability.reason}
            providerName={providerName}
            originalLmsUrl={capability.originalLmsUrl}
          />

          <div className="pt-2">
            <a
              href={capability.originalLmsUrl || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-hairline bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas hover:border-muted"
            >
              <span>Open in {providerName}</span>
              <SoftExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Case 4: Eligible & Ready to upload/submit */}
      {isEligible && !verifiedReceipt && stage === "idle" && (
        <div className="space-y-3">
          {/* Dropzone */}
          <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-hairline bg-canvas/60 p-6 text-center transition-colors hover:bg-canvas cursor-pointer">
            <SoftUploadCloudIcon className="h-6 w-6 text-muted" />
            <span className="mt-2 text-xs font-medium text-ink">
              Choose a file or drag & drop here
            </span>
            <span className="mt-0.5 text-[10px] text-faint">
              PDF, DOCX, or PKT up to 10 MB
            </span>
            <input
              type="file"
              onChange={handleFileDrop}
              className="sr-only"
            />
          </label>

          {/* Attached Files List */}
          {files.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                Attached Files ({files.length})
              </span>
              <div className="space-y-1">
                {files.map((file) => (
                  <AttachmentRow
                    key={file.id}
                    file={file}
                    onRemove={handleRemoveFile}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Action CTAs */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={handleStartSubmit}
              disabled={files.length === 0}
              className="flex-1 rounded-lg bg-[#265dad] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1e4a8a] disabled:bg-hairline disabled:text-faint cursor-pointer"
            >
              Submit to {providerName}
            </button>

            {capability?.originalLmsUrl && (
              <a
                href={capability.originalLmsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-muted hover:bg-canvas hover:text-ink"
              >
                <span>Open in LMS</span>
                <SoftExternalLinkIcon className="h-3 w-3" />
              </a>
            )}
          </div>
          <p className="text-[10px] text-faint leading-normal">
            ℹ Submitting will formally turn in your file(s) via the official {providerName} API.
          </p>
        </div>
      )}

      {/* Confirmation Dialog Overlay */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/20 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-5 shadow-lg space-y-4 text-xs">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-warning-bg p-2 text-warning">
                <SoftAlertTriangleIcon className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-ink">
                  Confirm Official Submission
                </h4>
                <p className="text-muted leading-relaxed">
                  You are about to officially turn in{" "}
                  <strong>{item.title}</strong> to{" "}
                  <strong>{providerName}</strong>.
                </p>
              </div>
            </div>

            <div className="rounded-md border border-hairline bg-canvas p-3 text-[11px] space-y-1">
              <span className="font-semibold text-ink">Files to submit:</span>
              <ul className="list-disc list-inside text-muted">
                {files.map((f) => (
                  <li key={f.id}>{f.name}</li>
                ))}
              </ul>
            </div>

            <p className="text-[11px] text-faint">
              This action interacts directly with your university account. Once
              verified, your instructor will see the coursework as turned in.
            </p>

            <div className="flex justify-end gap-2 pt-2 border-t border-hairline">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="rounded-lg border border-hairline px-3.5 py-2 font-medium text-muted hover:bg-canvas hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                className="rounded-lg bg-[#265dad] px-4 py-2 font-semibold text-white hover:bg-[#1e4a8a] cursor-pointer"
              >
                Confirm & Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
