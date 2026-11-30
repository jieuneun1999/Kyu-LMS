"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { SimulatedGrade } from "@/features/simulated-lms/contract";
import type { AcademicItem } from "@/features/academic-items/types";
import {
  ExternalLink,
  X,
  Check,
  Loader2,
  Upload,
  Info,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { academicDate } from "@/features/academic-items/schedule";
import type { GoogleSubmissionView } from "@/features/submissions/google-pilot";
import { GOOGLE_COPY, type SubmissionCopy } from "@/features/submissions/panel-copy";

type LedgerState =
  | "01_ready" // 01 Ready: Choose a file (empty dropzone)
  | "02_file_selected" // 02 File selected: Attached file, checks, Submit button
  | "03_review" // 03 Review: Summary list (File, Goes to, Account) + Turn in now
  | "04_turning_in" // 04 Turning in: 4 progressive animated sub-tasks
  | "05_receipt" // 05 Verified receipt: Confirmed by read-back, tabular record
  | "06_attached_not_turned_in" // 06 Attached, not turned in: Needs attention, amber callout
  | "07_couldnt_confirm" // 07 Couldn't confirm: Not confirmed, clock icon, Check now
  | "09_checking"
  | "08_not_eligible"; // 08 Not eligible: Submit in Classroom, no track, flat instruction

/** A provider-backed submission: Google Classroom or the simulated LMS. */
export type LiveSubmission = {
  result: GoogleSubmissionView | null;
  file: File | null;
  setFile: (file: File | null) => void;
  phase: "upload" | "attach" | "turn_in" | "refresh" | "reconnect" | null;
  error: string | null;
  perform: (action: "refresh" | "reconnect" | "submit") => Promise<void>;
  feedback?: { text: string; at: string } | null;
  grade?: SimulatedGrade | null;
  returned?: boolean;
  submittedAt?: string | null;
  late?: boolean;
};

interface SubmissionPanelProps {
  item: AcademicItem;
  live?: LiveSubmission;
  copy?: SubmissionCopy;
}

export function SubmissionPanel({
  item,
  live,
  copy = GOOGLE_COPY,
}: SubmissionPanelProps) {
  const [reviewing, setReviewing] = useState(false);
  const result = live?.result;
  const providerFile = result?.file;
  const eligible = result?.capability === "eligible" && !result.pending;
  const reconnect = result?.capability === "reconnect_required" || result?.capability === "insufficient_scopes";
  const missingAssociation = result?.capability === "not_developer_associated";
  const fileTooLarge = !!live?.file && live.file.size > copy.maxBytes;
  const savedReceipt = item.source === "google_classroom" && !item.stale ? item.submissionReceipt : undefined;
  const receipt = savedReceipt && (!result?.state || result.state === savedReceipt.googleState) ? savedReceipt : undefined;
  const classroomUrl = receipt?.alternateLink ?? item.sourceUrl ?? item.providerLink ?? "https://classroom.google.com";
  const providerState = result?.state ?? receipt?.googleState;
  const verifiedAt = result?.verifiedAt ? new Date(result.verifiedAt) : receipt?.observedAt;
  const verified = (providerState === "TURNED_IN" || providerState === "RETURNED") && !!verifiedAt;
  const returned = live?.returned || providerState === "RETURNED";
  const submissionTime = live?.submittedAt ?? result?.submittedAt;
  const submittedAt = submissionTime ? new Date(submissionTime) : receipt?.submittedAt;
  const late = live?.late ?? receipt?.late;
  const grade = returned ? live?.grade?.score ?? result?.assignedGrade ?? receipt?.assignedGrade : undefined;
  const gradeMaximum = live?.grade?.maxPoints ?? item.maxPoints;
  const writing = live?.phase === "upload" || live?.phase === "attach" || live?.phase === "turn_in";
  const step: LedgerState = verified ? "05_receipt"
    : !live ? "08_not_eligible"
    : writing ? "04_turning_in"
    : live.phase === "refresh" || live.phase === "reconnect" || (!result && !live.error) ? "09_checking"
    : live.error || result?.pending || result?.capability === "provider_unavailable" ? "07_couldnt_confirm"
    : !eligible ? "08_not_eligible"
    : reviewing ? "03_review"
    : providerFile?.state === "attached" ? "06_attached_not_turned_in"
    : live.file || providerFile?.state === "uploaded" ? "02_file_selected" : "01_ready";
  const subTaskStep = live?.phase === "upload" ? 1 : live?.phase === "attach" ? 2 : 3;
  const fileName = live?.file?.name ?? providerFile?.name;

  const handleStartTurnIn = () => {
    setReviewing(false);
    void live?.perform("submit");
  };
  const handleFileDrop = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) live?.setFile(file);
    event.target.value = "";
  };
  const handleRemoveFile = () => live?.setFile(null);

  // Track definition
  const trackLabels = [
    { num: 1, label: "Attach" },
    { num: 2, label: "Turn in" },
    { num: 3, label: "Verify" },
    { num: 4, label: "Receipt" },
  ];

  // Formatted date and metadata strings
  const dueFormatted = item.dueAt ? academicDate(item.dueAt, { dateStyle: "medium" }) : null;
  const courseCodeFormatted = item.courseName;
  const openClassroom = () => window.open(classroomUrl, "_blank", "noopener,noreferrer");
  const providerLabel = live ? copy.provider : item.source === "google_classroom" ? "Google Classroom" : item.source === "microsoft_teams" ? "Microsoft Teams" : "Original LMS";

  const statusPill = step === "09_checking" ? (
    <span role="status" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-info-bg px-2.5 py-0.5 text-xs font-medium text-info">
      <Loader2 aria-hidden="true" className="h-3 w-3 animate-spin" />Checking
    </span>
  ) : step === "05_receipt" ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-success-bg px-2.5 py-0.5 text-xs font-medium text-success">
      <span className="h-1.5 w-1.5 rounded-full bg-success" />
      <span>{returned ? "Returned" : "Turned in"}</span>
    </span>
  ) : step === "06_attached_not_turned_in" ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-medium text-warning">
      <span className="h-1.5 w-1.5 rounded-full bg-warning" />
      <span>Needs attention</span>
    </span>
  ) : step === "07_couldnt_confirm" ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-medium text-warning">
      <span className="h-1.5 w-1.5 rounded-full bg-warning" />
      <span>Not confirmed</span>
    </span>
  ) : step === "08_not_eligible" ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-pressed px-2.5 py-0.5 text-xs font-medium text-textPrimary">
      <span className="h-1.5 w-1.5 rounded-full bg-textSecondary" />
      <span>{reconnect ? copy.reconnectPill : "Submit in Classroom"}</span>
    </span>
  ) : step === "04_turning_in" ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-info-bg px-2.5 py-0.5 text-xs font-medium text-info">
      <span className="h-1.5 w-1.5 rounded-full bg-info animate-pulse" />
      <span>Turning in</span>
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-button-secondary px-2.5 py-0.5 text-xs font-medium text-textSecondary">
      <span className="h-1.5 w-1.5 rounded-full bg-track-off" />
      <span>Not submitted</span>
    </span>
  );

  return (
    <div className="space-y-4">
      {/* Stacked / Mobile Embedded Section Header */}
      <div className="xl:hidden border-t border-border/80 pt-6 flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="text-base sm:text-lg font-bold text-textPrimary tracking-tight">
          Your submission
        </h2>
        {statusPill}
      </div>

      {/* ============================================================== */}
      {/* 1. MAIN "DIRECTION A: LEDGER" CARD CONTAINER                   */}
      {/* ============================================================== */}
      <div className="min-w-0 overflow-hidden rounded-2xl border border-border/90 bg-surface p-3.5 min-[375px]:p-4 sm:p-5 xl:p-6 shadow-xl shadow-slate-200/60 dark:shadow-black/40 transition-all">
        {/* Top Header: Title, Provider context, and Status Pill */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-textPrimary tracking-tight">
              {copy.title}
            </h3>
            <p className="mt-0.5 text-xs text-textSecondary font-normal break-words">
              {copy.provider} ·{" "}
              {step === "09_checking"
                ? "checking status"
                : step === "05_receipt"
                ? "verified by read-back"
                : step === "07_couldnt_confirm"
                ? copy === GOOGLE_COPY ? "waiting on Classroom" : "waiting on the simulated LMS"
                : step === "08_not_eligible"
                ? "submit there"
                : "not yet verified"}
            </p>
          </div>

          <div className="hidden xl:inline-flex shrink-0">{statusPill}</div>
        </div>

        {/* Assignment Info Banner (Desktop sticky right-rail only) */}
        <div className="mt-4 hidden xl:flex items-center justify-between gap-3 rounded-xl bg-canvas/80 p-3.5">
          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-textPrimary truncate">
              {item.title}
            </h4>
            <p className="text-[11px] text-textSecondary font-normal mt-0.5 truncate">
              {[courseCodeFormatted, dueFormatted && "Due " + dueFormatted].filter(Boolean).join(" · ")}
            </p>
          </div>

        </div>

        {/* ============================================================== */}
        {/* THE 4-STEP TRACK                                               */}
        {/* ============================================================== */}
        {step !== "09_checking" && (
          <div className="mt-5 grid grid-cols-4 gap-2">
            {trackLabels.map((t) => {
              // Track coloring logic per exact state
              let barColor = "bg-pressed";
              let labelClass = "text-textTertiary font-normal";

              if (step === "05_receipt") {
                barColor = "bg-success";
                labelClass = "text-textSecondary font-normal";
              } else if (step === "06_attached_not_turned_in") {
                if (t.num === 1) barColor = "bg-primary";
                if (t.num === 2) {
                  barColor = "bg-warning";
                  labelClass = "text-warning font-semibold";
                }
              } else if (step === "07_couldnt_confirm") {
                if (t.num === 1 || t.num === 2) barColor = "bg-primary";
                if (t.num === 3) {
                  barColor = "bg-warning";
                  labelClass = "text-warning font-semibold";
                }
              } else if (step === "01_ready" || step === "02_file_selected") {
                if (t.num === 1) {
                  barColor = "bg-primary";
                  labelClass = "text-textPrimary font-bold";
                }
              } else if (step === "03_review") {
                if (t.num === 1) barColor = "bg-primary";
                if (t.num === 2) {
                  barColor = "bg-primary";
                  labelClass = "text-textPrimary font-bold";
                }
              } else if (step === "08_not_eligible") {
                if (t.num === 2) labelClass = "text-textPrimary font-bold";
              } else if (step === "04_turning_in") {
                if (t.num === 1 || t.num === 2) barColor = "bg-primary";
                if (t.num === 3) {
                  barColor = "bg-primary animate-pulse";
                  labelClass = "text-textPrimary font-bold";
                }
              }

              return (
                <div key={t.num} className="min-w-0 space-y-1.5 text-left">
                  <div
                    className={cn(
                      "h-1 w-full rounded-full transition-all duration-300",
                      barColor
                    )}
                  />
                  <span
                    className={cn(
                      "block truncate text-[10px] sm:text-[11px] tracking-tight transition-colors",
                      labelClass
                    )}
                  >
                    {t.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Divider separator */}
        <div className="my-5 border-t border-border" />

        {/* ============================================================== */}
        {/* STATE 01: READY (Choose a file dropzone)                       */}
        {/* ============================================================== */}
        {step === "01_ready" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/90 bg-canvas/50 p-5 min-[375px]:p-6 sm:p-7 text-center hover:bg-canvas transition-colors cursor-pointer group">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-today-band text-link group-hover:scale-105 transition-transform mb-2">
                <Upload className="h-4.5 w-4.5" />
              </div>
              <span className="text-xs font-bold text-textPrimary">
                Choose a file
              </span>
              <span className="text-[11px] text-textTertiary font-normal mt-0.5">
                {copy.fileHint}
              </span>
              <input
                type="file"
                onChange={handleFileDrop}
                className="sr-only"
                accept={copy.accept}
              />
            </label>

            <button
              type="button"
              disabled
              className="inline-flex min-h-[44px] md:min-h-[42px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-button-secondary px-3 text-[11px] sm:text-xs font-semibold text-textTertiary cursor-not-allowed text-center transition-all"
            >
              {copy.submit}
            </button>

          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 02: FILE SELECTED                                        */}
        {/* ============================================================== */}
        {step === "02_file_selected" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            {/* File Container Row */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-canvas p-3 min-[375px]:p-3.5 shadow-2xs">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-danger-bg text-danger font-extrabold text-[10px] tracking-wider uppercase">
                  {fileName?.toLowerCase().endsWith(".docx") ? "DOCX" : fileName?.toLowerCase().endsWith(".pptx") ? "PPTX" : "PDF"}
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-textPrimary block truncate">
                    {fileName}
                  </span>
                  <span className="text-[11px] text-textTertiary font-normal block mt-0.5">
                    {providerFile?.state === "uploaded" ? copy.fileUploaded : "Ready to upload"}
                  </span>
                </div>
              </div>

              {!!live?.file && <button
                type="button"
                onClick={handleRemoveFile}
                className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] shrink-0 items-center justify-center rounded-lg p-1.5 text-textTertiary hover:bg-pressed/60 hover:text-textSecondary transition-colors cursor-pointer"
                title="Remove file"
                aria-label="Remove file"
              >
                <X className="h-4 w-4" />
              </button>}
            </div>

            {/* Validation checks */}
            {fileTooLarge && <p role="alert" className="text-xs text-danger">{copy.tooLarge}</p>}

            {/* Primary Action Button */}
            <div>
              <button
                type="button"
                disabled={fileTooLarge}
                onClick={() => setReviewing(true)}
                className="inline-flex min-h-[44px] md:min-h-[42px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-primary hover:bg-primary-hover text-primary-text px-3 text-[11px] sm:text-xs font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
              >
                {copy.submit}
              </button>
              <p className="mt-2 text-center text-[11px] text-textTertiary font-normal">
                You’ll review the details before anything is turned in.
              </p>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 03: REVIEW BEFORE YOU TURN IN                           */}
        {/* ============================================================== */}
        {step === "03_review" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            <h4 className="text-sm font-bold text-textPrimary">
              Review before you turn in
            </h4>

            {/* Summary List */}
            <div className="rounded-xl bg-canvas/80 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-textSecondary font-normal shrink-0">File</span>
                <span className="font-semibold text-textPrimary truncate min-w-0 text-right">
                  {fileName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-textSecondary font-normal shrink-0">Goes to</span>
                <span className="font-semibold text-textPrimary truncate min-w-0 text-right">
                  {copy.provider}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-textSecondary font-normal shrink-0">Account</span>
                <span className="font-mono text-[11px] text-textPrimary font-normal truncate min-w-0 text-right">
                  {copy.account}
                </span>
              </div>
            </div>

            {/* Information Callout */}
            <div className="flex items-start gap-2 rounded-xl bg-canvas p-3 text-[11px] text-textSecondary leading-relaxed font-normal">
              <Info className="h-4 w-4 shrink-0 text-textTertiary mt-0.5" />
              <p>
                {copy.reviewNote}
              </p>
            </div>

            {/* Action Buttons: Back + Turn in now */}
            <div className="@container/sub-actions w-full pt-1">
              <div className="grid grid-cols-1 gap-2 @[240px]/sub-actions:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setReviewing(false)}
                  className="inline-flex min-h-[44px] md:min-h-[40px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-button-secondary hover:bg-pressed text-textSecondary px-3 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer text-center"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleStartTurnIn}
                  className="inline-flex min-h-[44px] md:min-h-[40px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-primary hover:bg-primary-hover text-primary-text px-3 text-xs font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
                >
                  Turn in now
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 04: TURNING IN (4 Animated progressive sub-tasks)        */}
        {/* ============================================================== */}
        {step === "04_turning_in" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            <div className="space-y-3 py-1">
              {/* Sub-task 1 */}
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {subTaskStep > 1 ? (
                    <div className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-success text-surface">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </div>
                  ) : (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-link" />
                  )}
                </div>
                <div>
                  <h5 className="text-xs font-semibold text-textPrimary leading-tight">
                    {copy.steps[0][0]}
                  </h5>
                  <p className="text-[11px] text-textTertiary font-normal mt-0.5">
                    {copy.steps[0][1]}
                  </p>
                </div>
              </div>

              {/* Sub-task 2 */}
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {subTaskStep > 2 ? (
                    <div className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-success text-surface">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </div>
                  ) : subTaskStep === 2 ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-link" />
                  ) : (
                    <span className="block h-4.5 w-4.5 rounded-full border border-border bg-button-secondary" />
                  )}
                </div>
                <div>
                  <h5
                    className={cn(
                      "text-xs leading-tight transition-colors",
                      subTaskStep >= 2
                        ? "font-semibold text-textPrimary"
                        : "font-normal text-textTertiary"
                    )}
                  >
                    {copy.steps[1][0]}
                  </h5>
                  <p className="text-[11px] text-textTertiary font-normal mt-0.5">
                    {copy.steps[1][1]}
                  </p>
                </div>
              </div>

              {/* Sub-task 3 */}
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {subTaskStep > 3 ? (
                    <div className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-success text-surface">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </div>
                  ) : subTaskStep === 3 ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-link" />
                  ) : (
                    <span className="block h-4.5 w-4.5 rounded-full border border-border bg-button-secondary" />
                  )}
                </div>
                <div>
                  <h5
                    className={cn(
                      "text-xs leading-tight transition-colors",
                      subTaskStep >= 3
                        ? "font-semibold text-textPrimary"
                        : "font-normal text-textTertiary"
                    )}
                  >
                    {copy.steps[2][0]}
                  </h5>
                  <p className="text-[11px] text-textTertiary font-normal mt-0.5">
                    {copy.steps[2][1]}
                  </p>
                </div>
              </div>

              {/* Sub-task 4 */}
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {subTaskStep >= 4 ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-link" />
                  ) : (
                    <span className="block h-4.5 w-4.5 rounded-full border border-border bg-button-secondary" />
                  )}
                </div>
                <div>
                  <h5
                    className={cn(
                      "text-xs leading-tight transition-colors",
                      subTaskStep >= 4
                        ? "font-semibold text-textPrimary"
                        : "font-normal text-textTertiary"
                    )}
                  >
                    {copy.steps[3][0]}
                  </h5>
                  <p className="text-[11px] text-textTertiary font-normal mt-0.5">
                    {copy.steps[3][1]}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-center text-[11px] text-textTertiary font-normal">
              If you leave this page, check the status when you return.
            </p>

            <button
              type="button"
              disabled
              className="inline-flex min-h-[44px] md:min-h-[42px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-button-secondary text-textTertiary px-3 text-xs font-medium cursor-not-allowed"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-textTertiary" />
              <span>Turning in…</span>
            </button>
          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 05: VERIFIED RECEIPT (Solid Green Success Circle Icon)   */}
        {/* ============================================================== */}
        {step === "05_receipt" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            {/* Solid Green Box & Solid Green Circle with White Check */}
            <div className="flex items-start gap-3 rounded-xl bg-success-bg p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success text-surface shadow-xs p-1.5">
                <Check className="h-4.5 w-4.5 stroke-[2.5]" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-success">{returned ? "Returned" : copy.receiptTitle}</h4>
                <p className="text-xs text-success font-normal">
                  {copy.receiptDetail}
                </p>
              </div>
            </div>

            {/* Tabular Ledger Record */}
            <div className="divide-y divide-border rounded-xl bg-canvas/80 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-3 py-1.5">
                <span className="text-textSecondary font-normal shrink-0">Verified</span>
                <span className="font-semibold text-textPrimary min-w-0 truncate text-right">
                  {verifiedAt && academicDate(verifiedAt, { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </div>
              {submittedAt && <div className="flex items-center justify-between gap-3 py-1.5">
                <span className="text-textSecondary font-normal shrink-0">Submitted</span>
                <span className="font-normal text-textPrimary min-w-0 truncate text-right">{academicDate(submittedAt, { dateStyle: "medium", timeStyle: "short" })}</span>
              </div>}
              {late !== undefined && <div className="flex items-center justify-between gap-3 py-1.5">
                <span className="text-textSecondary font-normal shrink-0">Timing</span>
                <span className="font-normal text-textPrimary">{late ? "Late" : "On time"}</span>
              </div>}
              {typeof grade === "number" && <div className="flex items-center justify-between gap-3 py-1.5">
                <span className="text-textSecondary font-normal shrink-0">Grade</span>
                <span className="font-normal text-textPrimary">{grade}{typeof gradeMaximum === "number" ? ` / ${gradeMaximum}` : ""}</span>
              </div>}
              {providerFile?.state === "attached" && <div className="flex items-center justify-between gap-3 py-1.5">
                <span className="text-textSecondary font-normal shrink-0">File</span>
                <span className="font-normal text-textPrimary min-w-0 truncate text-right">
                  {providerFile?.name}
                </span>
              </div>}
            </div>

            {live?.feedback && (
              <div className="rounded-xl bg-canvas/80 p-3.5 space-y-1 text-xs">
                <span className="block text-textSecondary font-normal">Teacher feedback</span>
                <p className="whitespace-pre-wrap break-words font-normal text-textPrimary">{live.feedback.text}</p>
                <span className="block text-[11px] text-textTertiary font-normal">
                  {academicDate(new Date(live.feedback.at), { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </div>
            )}

            {/* Action Button: View in LMS */}
            <button
              type="button"
              onClick={openClassroom}
              className="inline-flex min-h-[44px] md:min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-border bg-surface hover:bg-canvas text-textPrimary px-3 text-[11px] sm:text-xs font-medium shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
            >
              <span>{copy.view}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-textTertiary" />
            </button>

            {/* Footnote Link */}
            {!returned && <p className="text-center text-xs text-textTertiary font-normal">
              Need to change it?{" "}
              <button
                type="button"
                onClick={openClassroom}
                className="inline-flex min-h-[44px] md:min-h-0 -my-2 md:my-0 items-center text-textSecondary underline hover:text-textPrimary cursor-pointer font-normal"
              >
                {copy.unsubmit}
              </button>
            </p>}
          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 06: ATTACHED, NOT TURNED IN (Solid Amber Warning Box)    */}
        {/* ============================================================== */}
        {step === "06_attached_not_turned_in" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            {/* Solid Soft-Amber Warning Box */}
            <div className="flex items-start gap-3 rounded-xl bg-warning-bg p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warning-bg text-warning">
                <AlertTriangle className="h-4.5 w-4.5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-warning">
                  Attached, but not turned in
                </h4>
                <p className="text-xs text-warning font-normal leading-relaxed">
                  {fileName ? fileName + " is attached. Review it before turning in." : "Review the attached file before turning in."}
                </p>
              </div>
            </div>

            {/* Action Buttons: Try turning in again & Open in LMS */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setReviewing(true)}
                className="inline-flex min-h-[44px] md:min-h-[40px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-primary hover:bg-primary-hover text-primary-text px-3 text-[11px] sm:text-xs font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
              >
                Review and turn in
              </button>
              <button
                type="button"
                onClick={openClassroom}
                className="inline-flex min-h-[44px] md:min-h-[40px] w-full items-center justify-center whitespace-nowrap rounded-xl border border-border bg-surface hover:bg-canvas text-textPrimary px-3 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer text-center"
              >
                {copy.open}
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 07: COULDN'T CONFIRM (Soft Clay Box with Clock Icon)     */}
        {/* ============================================================== */}
        {step === "07_couldnt_confirm" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            {/* Soft Clay Wash Box */}
            <div className="flex items-start gap-3 rounded-xl bg-warning-bg/80 p-3.5 shadow-2xs">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warning-bg text-warning shadow-2xs">
                <Clock className="h-4.5 w-4.5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-warning">
                  We can’t confirm it yet
                </h4>
                <p className="text-xs text-warning/80 font-normal leading-relaxed">
                  {live?.error ?? copy.checkFallback}
                </p>
              </div>
            </div>

            {/* Action Buttons: Check now + Open LMS equal width, single line; stack on narrow screens */}
            <div className="@container/sub-actions w-full pt-1">
              <div className="grid grid-cols-1 gap-2 @[276px]/sub-actions:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void live?.perform("refresh")}
                  className="inline-flex min-h-[44px] md:min-h-[40px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-primary hover:bg-primary-hover text-primary-text px-3 text-xs font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
                >
                  Check now
                </button>
                <button
                  type="button"
                  onClick={openClassroom}
                  className="inline-flex min-h-[44px] md:min-h-[40px] w-full items-center justify-center whitespace-nowrap rounded-xl border border-border bg-surface hover:bg-canvas text-textPrimary px-3 text-xs font-semibold transition-colors cursor-pointer text-center"
                >
                  {copy.openShort}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 08: NOT ELIGIBLE (Graphite Tone, Flat Instruction Text)  */}
        {/* ============================================================== */}
        {step === "08_not_eligible" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            <div className="rounded-xl bg-canvas p-4 space-y-1.5 shadow-2xs">
              <h4 className="text-sm font-bold text-textPrimary">
                {reconnect ? copy.reconnectTitle : "Turn this in on " + providerLabel}
              </h4>
              <p className="text-xs text-textSecondary font-normal leading-relaxed">
                {reconnect ? copy.reconnectBody
                  : missingAssociation
                    ? "This assignment wasn’t created through Kyu, so Google only allows turning it in from Classroom. Kyu shows the official status once it can read it."
                    : "Use the course platform to turn this in and check the current status."}
              </p>
            </div>

            <button
              type="button"
              onClick={reconnect && live ? () => void live.perform("reconnect") : openClassroom}
              className="inline-flex min-h-[44px] md:min-h-[42px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-ink hover:bg-ink/90 text-surface px-3 text-[11px] sm:text-xs font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
            >
              <span>{reconnect ? copy.reconnectTitle : "Open in " + providerLabel}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-surface/70" />
            </button>

            <p className="text-center text-xs text-textTertiary font-normal">
              Kyu updates this status when it receives confirmation from the course platform.
            </p>
          </div>
        )}
      </div>

      {/* 2. Source Details Card (Clean, Flat & Borderless) */}
      <div className="min-w-0 rounded-xl bg-canvas p-3.5 min-[375px]:p-4 xl:p-5 space-y-2.5 sm:space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-textTertiary">
          Source Details
        </h4>
        <div className="divide-y divide-border text-xs">
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-textSecondary font-normal shrink-0">Provider</span>
            <span className="font-semibold text-textPrimary text-right truncate">
              {providerLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-textSecondary font-normal shrink-0">Environment</span>
            <span className="font-semibold text-textPrimary text-right truncate">
              {live ? copy.environment : "Original LMS"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-textSecondary font-normal shrink-0">Verification</span>
            <span className="font-semibold text-textPrimary text-right truncate">
              {step === "05_receipt"
                ? copy.verification
                : "Pending turn-in"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
