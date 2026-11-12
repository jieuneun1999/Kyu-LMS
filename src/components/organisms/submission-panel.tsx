"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import type { AcademicItem } from "@/features/academic-items/types";
import type {
  SubmissionCapability,
  AttachedFile,
} from "@/features/submissions/types";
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
import { format } from "date-fns";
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
  returned?: boolean;
  submittedAt?: string | null;
  late?: boolean;
};

interface SubmissionPanelProps {
  item: AcademicItem;
  capability?: SubmissionCapability;
  live?: LiveSubmission;
  copy?: SubmissionCopy;
}

function determineInitialState(item: AcademicItem): LedgerState {
  // Phase 1 persistent bindings:
  // 1. OOP201: State 08 (Not eligible / Submit in Classroom)
  if (
    item.id === "demo-oop-201" ||
    item.courseCode === "OOP201" ||
    item.source === "imported" ||
    item.source === "personal"
  ) {
    return "08_not_eligible";
  }
  // 2. PM101: State 07 (Couldn't confirm)
  if (
    item.id === "demo-pm-101" ||
    item.courseCode === "PM101"
  ) {
    return "07_couldnt_confirm";
  }
  // 3. DSA301: State 06 (Attached, not turned in)
  if (item.id === "demo-dsa-301" || item.courseCode === "DSA301") {
    return "06_attached_not_turned_in";
  }
  // 4. IM201: State 05 (Verified submission / Turned in)
  if (
    item.id === "demo-im-201" ||
    item.courseCode === "IM201" ||
    item.officialStatus === "submitted"
  ) {
    return "05_receipt";
  }
  return "01_ready";
}

export function SubmissionPanel({
  item,
  capability,
  live,
  copy = GOOGLE_COPY,
}: SubmissionPanelProps) {
  const [demoStep, setStep] = useState<LedgerState>(() => item.isDemo ? determineInitialState(item) : "08_not_eligible");
  const [reviewing, setReviewing] = useState(false);
  const result = live?.result;
  const providerFile = result?.file;
  const eligible = result?.capability === "eligible" && !result.pending;
  const reconnect = result?.capability === "reconnect_required" || result?.capability === "insufficient_scopes";
  const missingAssociation = result?.capability === "not_developer_associated" ||
    (item.isDemo && item.source === "google_classroom");
  const fileTooLarge = !!live?.file && live.file.size > copy.maxBytes;
  const classroomUrl = (live ? item.sourceUrl ?? item.providerLink : capability?.originalLmsUrl) ?? "https://classroom.google.com";

  // Attached files state
  const isIM =
    item.courseCode === "IM201" ||
    item.courseName.toLowerCase().includes("information") ||
    item.courseName.toLowerCase().includes("info");
  const isPM =
    item.courseCode === "PM101" ||
    item.courseName.toLowerCase().includes("project");
  const isOOP =
    item.courseCode === "OOP201" ||
    item.courseName.toLowerCase().includes("object");

  const defaultFileName = isIM
    ? "Moreno_SQL_Exercise.pdf"
    : item.courseCode === "DSA301"
    ? "Moreno_Stacks_Queues.pdf"
    : isPM
    ? "Sprint_1_Backlog.pdf"
    : isOOP
    ? "Portfolio_Website_Link.pdf"
    : `${item.courseCode}_Submission_Report.pdf`;

  const [files, setFiles] = useState<AttachedFile[]>(() => {
    if (!item.isDemo || live) return [];
    const initial = determineInitialState(item);
    if (initial === "01_ready") {
      return [];
    }
    return [
      {
        id: "f1",
        name: defaultFileName,
        size: 421888, // 412 KB
        mimeType: "application/pdf",
        state: "ready",
      },
    ];
  });

  // Turning in progressive sub-task milestone counter (1 to 4)
  const [demoSubTaskStep, setSubTaskStep] = useState<number>(1);

  // Receipt & verification data
  const [receiptData, setReceiptData] = useState<{
    timestamp: Date;
    receiptId: string;
  }>({
    timestamp: new Date(),
    receiptId: "Cg4ODk…Mz7",
  });

  const verified = result?.state === "TURNED_IN" && !!result.verifiedAt;
  const writing = live?.phase === "upload" || live?.phase === "attach" || live?.phase === "turn_in";
  const step: LedgerState = !live ? demoStep
    : verified ? "05_receipt"
    : writing ? "04_turning_in"
    : live.phase === "refresh" || live.phase === "reconnect" || (!result && !live.error) ? "09_checking"
    : live.error || result?.pending || result?.capability === "provider_unavailable" ? "07_couldnt_confirm"
    : !eligible ? "08_not_eligible"
    : reviewing ? "03_review"
    : providerFile?.state === "attached" ? "06_attached_not_turned_in"
    : live.file || providerFile?.state === "uploaded" ? "02_file_selected" : "01_ready";
  const subTaskStep = !live ? demoSubTaskStep : live.phase === "upload" ? 1 : live.phase === "attach" ? 2 : 3;
  const fileName = live ? (live.file?.name ?? providerFile?.name) : (files[0]?.name ?? defaultFileName);

  // Animated progression through the 4 sub-tasks when in "04_turning_in" state
  useEffect(() => {
    if (live || demoStep !== "04_turning_in") return;

    const timer1 = setTimeout(() => setSubTaskStep(2), 500);
    const timer2 = setTimeout(() => setSubTaskStep(3), 1000);
    const timer3 = setTimeout(() => setSubTaskStep(4), 1500);
    const timer4 = setTimeout(() => {
      setReceiptData({
        timestamp: new Date(),
        receiptId: `Cg4ODk…${Math.random().toString(36).substring(2, 5)}`,
      });
      setStep("05_receipt");
    }, 2100);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
    };
  }, [demoStep, live]);

  // Handle starting turn-in process
  const handleStartTurnIn = () => {
    if (live) {
      setReviewing(false);
      void live.perform("submit");
      return;
    }
    setSubTaskStep(1);
    setStep("04_turning_in");
  };

  // Handle file selection / drop
  const handleFileDrop = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (live) {
        live.setFile(file);
        e.target.value = "";
        return;
      }
      const newFile: AttachedFile = {
        id: `file-${Date.now()}`,
        name: file.name,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
        state: "ready",
      };
      setFiles([newFile]);
      setStep("02_file_selected");
    }
  };

  const handleRemoveFile = () => {
    if (live) {
      live.setFile(null);
      return;
    }
    setFiles([]);
    setStep("01_ready");
  };

  const handleResetToReady = () => {
    setFiles([]);
    setStep("01_ready");
  };

  // Track definition
  const trackLabels = [
    { num: 1, label: "Attach" },
    { num: 2, label: "Turn in" },
    { num: 3, label: "Verify" },
    { num: 4, label: "Receipt" },
  ];

  // Formatted date and metadata strings
  const dueFormatted = item.dueAt ? academicDate(item.dueAt, { dateStyle: "medium" }) : null;
  const courseCodeFormatted = isIM && !live ? "Information Management" : item.courseName;
  const openClassroom = () => window.open(classroomUrl, "_blank", "noopener,noreferrer");
  const providerLabel = live ? copy.provider : item.source === "google_classroom" ? "Google Classroom" : item.source === "microsoft_teams" ? "Microsoft Teams" : "Original LMS";

  return (
    <div className="space-y-4">
      {/* ============================================================== */}
      {/* 1. MAIN "DIRECTION A: LEDGER" CARD CONTAINER                   */}
      {/* ============================================================== */}
      <div className="rounded-2xl border border-border/90 bg-surface p-6 shadow-xl shadow-slate-200/60 dark:shadow-black/40 transition-all">
        {/* Top Header: Title, Provider context, and Status Pill */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-textPrimary tracking-tight">
              {copy.title}
            </h3>
            <p className="mt-0.5 text-xs text-textSecondary font-normal">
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

          {/* Dynamic Solid Status Pill per Reference PDF */}
          {step === "09_checking" ? (
            <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-info-bg px-2.5 py-0.5 text-xs font-medium text-info">
              <Loader2 aria-hidden="true" className="h-3 w-3 animate-spin" />Checking
            </span>
          ) : step === "05_receipt" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-2.5 py-0.5 text-xs font-medium text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              <span>{live?.returned ? "Returned" : "Turned in"}</span>
            </span>
          ) : step === "06_attached_not_turned_in" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-medium text-warning">
              <span className="h-1.5 w-1.5 rounded-full bg-warning" />
              <span>Needs attention</span>
            </span>
          ) : step === "07_couldnt_confirm" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-medium text-warning">
              <span className="h-1.5 w-1.5 rounded-full bg-warning" />
              <span>Not confirmed</span>
            </span>
          ) : step === "08_not_eligible" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pressed px-2.5 py-0.5 text-xs font-medium text-textPrimary">
              <span className="h-1.5 w-1.5 rounded-full bg-textSecondary" />
              <span>{reconnect ? copy.reconnectPill : "Submit in Classroom"}</span>
            </span>
          ) : step === "04_turning_in" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-info-bg px-2.5 py-0.5 text-xs font-medium text-info">
              <span className="h-1.5 w-1.5 rounded-full bg-info animate-pulse" />
              <span>Turning in</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-button-secondary px-2.5 py-0.5 text-xs font-medium text-textSecondary">
              <span className="h-1.5 w-1.5 rounded-full bg-track-off" />
              <span>Not submitted</span>
            </span>
          )}
        </div>

        {/* Assignment Info Banner (Directly under header) */}
        <div className="mt-4 rounded-xl bg-canvas/80 p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-textPrimary truncate">
              {item.title}
            </h4>
            <p className="text-[11px] text-textSecondary font-normal mt-0.5 truncate">
              {live ? [courseCodeFormatted, dueFormatted && "Due " + dueFormatted].filter(Boolean).join(" · ")
                : step === "07_couldnt_confirm" || item.id === "demo-pm-101"
                ? "Project Management · Google Classroom · Demo"
                : step === "08_not_eligible" || item.id === "demo-oop-201"
                ? "Object Oriented Programming · Google Classroom · Demo"
                : `${courseCodeFormatted} · Due ${dueFormatted ?? "Wed, Oct 28"}`}
            </p>
          </div>

          {!live && (step === "05_receipt" ? (
            <span className="inline-flex items-center rounded-md bg-success-bg px-2 py-0.5 text-[11px] font-medium text-success shrink-0">
              On time
            </span>
          ) : (
            <span className="inline-flex items-center rounded-md bg-surface border border-border/80 px-2 py-0.5 text-[11px] font-medium text-textSecondary shrink-0 shadow-2xs">
              4 days left
            </span>
          ))}
        </div>

        {/* ============================================================== */}
        {/* THE 4-STEP TRACK (Omitted completely in State 08 Not Eligible)  */}
        {/* ============================================================== */}
        {step !== "08_not_eligible" && step !== "09_checking" && (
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
              } else if (step === "04_turning_in") {
                if (t.num === 1 || t.num === 2) barColor = "bg-primary";
                if (t.num === 3) {
                  barColor = "bg-primary animate-pulse";
                  labelClass = "text-textPrimary font-bold";
                }
              }

              return (
                <div key={t.num} className="space-y-1.5 text-left">
                  <div
                    className={cn(
                      "h-1 w-full rounded-full transition-all duration-300",
                      barColor
                    )}
                  />
                  <span
                    className={cn(
                      "block text-[11px] tracking-tight transition-colors",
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
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/90 bg-canvas/50 p-7 text-center hover:bg-canvas transition-colors cursor-pointer group">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-today-band text-link group-hover:scale-105 transition-transform mb-2">
                <Upload className="h-4.5 w-4.5" />
              </div>
              <span className="text-xs font-bold text-textPrimary">
                Choose a file
              </span>
              <span className="text-[11px] text-textTertiary font-normal mt-0.5">
                {live ? copy.fileHint : "PDF or DOCX · type and size limits come from Classroom"}
              </span>
              <input
                type="file"
                onChange={handleFileDrop}
                className="sr-only"
                accept={live ? copy.accept : ".pdf,.docx,.xlsx"}
              />
            </label>

            <button
              type="button"
              disabled
              className="w-full rounded-xl bg-button-secondary py-3 px-4 text-xs sm:text-sm font-semibold text-textTertiary cursor-not-allowed text-center transition-all"
            >
              {copy.submit}
            </button>

            {!live && <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setFiles([
                    {
                      id: "f1",
                      name: defaultFileName,
                      size: 421888,
                      mimeType: "application/pdf",
                      state: "ready",
                    },
                  ]);
                  setStep("02_file_selected");
                }}
                className="text-xs font-normal text-link hover:underline cursor-pointer"
              >
                Use sample student file
              </button>
            </div>}
          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 02: FILE SELECTED                                        */}
        {/* ============================================================== */}
        {step === "02_file_selected" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            {/* File Container Row */}
            <div className="flex items-center justify-between rounded-xl bg-canvas p-3.5 shadow-2xs">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-danger-bg text-danger font-extrabold text-[10px] tracking-wider uppercase">
                  {fileName?.toLowerCase().endsWith(".docx") ? "DOCX" : fileName?.toLowerCase().endsWith(".pptx") ? "PPTX" : "PDF"}
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-textPrimary block truncate">
                    {fileName}
                  </span>
                  <span className="text-[11px] text-textTertiary font-normal block mt-0.5">
                    {live ? (providerFile?.state === "uploaded" ? copy.fileUploaded : "Ready to upload") : "412 KB · ready, not uploaded yet"}
                  </span>
                </div>
              </div>

              {(!live || !!live.file) && <button
                type="button"
                onClick={handleRemoveFile}
                className="rounded-lg p-1.5 text-textTertiary hover:bg-pressed/60 hover:text-textSecondary transition-colors cursor-pointer"
                title="Remove file"
              >
                <X className="h-4 w-4" />
              </button>}
            </div>

            {/* Validation checks */}
            {fileTooLarge && <p role="alert" className="text-xs text-danger">{copy.tooLarge}</p>}
            {!live && <div className="flex items-center gap-4 text-[11px] text-textSecondary font-normal px-1">
              <span className="inline-flex items-center gap-1.5 text-success">
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                <span>File type allowed</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-success">
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                <span>Within size limit</span>
              </span>
            </div>}

            {/* Primary Action Button */}
            <div>
              <button
                type="button"
                disabled={fileTooLarge}
                onClick={() => live ? setReviewing(true) : setStep("03_review")}
                className="w-full rounded-xl bg-primary hover:bg-primary-hover text-primary-text py-3 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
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
              <div className="flex items-center justify-between">
                <span className="text-textSecondary font-normal">File</span>
                <span className="font-semibold text-textPrimary truncate max-w-[200px]">
                  {fileName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-textSecondary font-normal">Goes to</span>
                <span className="font-semibold text-textPrimary">
                  {copy.provider}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-textSecondary font-normal">Account</span>
                <span className="font-mono text-[11px] text-textPrimary font-normal">
                  {live ? copy.account : "Google test account a••••@gmail.com"}
                </span>
              </div>
            </div>

            {/* Information Callout */}
            <div className="flex items-start gap-2 rounded-xl bg-canvas p-3 text-[11px] text-textSecondary leading-relaxed font-normal">
              <Info className="h-4 w-4 shrink-0 text-textTertiary mt-0.5" />
              <p>
                {live ? copy.reviewNote : "Turning in makes this your official submission in Google Classroom. To change it later, unsubmit in Classroom."}
              </p>
            </div>

            {/* Action Buttons: Back + Turn in now */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => live ? setReviewing(false) : setStep("02_file_selected")}
                className="w-1/3 rounded-xl bg-button-secondary hover:bg-pressed text-textSecondary py-2.5 px-3 text-xs sm:text-sm font-medium transition-all active:scale-[0.98] cursor-pointer text-center"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleStartTurnIn}
                className="flex-1 rounded-xl bg-primary hover:bg-primary-hover text-primary-text py-2.5 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
              >
                Turn in now
              </button>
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
              {live ? "If you leave this page, check the status when you return." : "You can leave this page. Kyu won’t turn it in twice."}
            </p>

            <button
              type="button"
              disabled
              className="w-full rounded-xl bg-button-secondary text-textTertiary py-3 px-4 text-xs font-medium cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Loader2 className="h-4 w-4 animate-spin text-textTertiary" />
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
                <h4 className="text-sm font-bold text-success">{live?.returned ? "Returned · " + copy.receiptTitle : copy.receiptTitle}</h4>
                <p className="text-xs text-success font-normal">
                  {live ? copy.receiptDetail : "Sample Classroom receipt"}
                </p>
              </div>
            </div>

            {/* Tabular Ledger Record */}
            <div className="divide-y divide-border rounded-xl bg-canvas/80 p-3.5 text-xs">
              <div className="flex items-center justify-between py-1.5">
                <span className="text-textSecondary font-normal">{live ? "Verified" : "Turned in"}</span>
                <span className="font-semibold text-textPrimary">
                  {live && result?.verifiedAt ? academicDate(new Date(result.verifiedAt), { dateStyle: "medium", timeStyle: "short" }) : format(receiptData.timestamp, "EEE, MMM d · h:mm a")}
                </span>
              </div>
              {(!live || live.submittedAt) && <div className="flex items-center justify-between py-1.5">
                <span className="text-textSecondary font-normal">Timing</span>
                <span className="font-normal text-textPrimary">{live?.late ? "Late" : "On time"}</span>
              </div>}
              {(!live || providerFile?.state === "attached") && <div className="flex items-center justify-between py-1.5">
                <span className="text-textSecondary font-normal">File</span>
                <span className="font-normal text-textPrimary truncate max-w-[190px]">
                  {live ? providerFile?.name : fileName}
                </span>
              </div>}
              {!live && <div className="flex items-center justify-between py-1.5">
                <span className="text-textSecondary font-normal">Classroom ID</span>
                <span className="font-mono text-textPrimary font-normal">
                  {receiptData.receiptId}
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

            {/* Action Button: View in Google Classroom */}
            <button
              type="button"
              onClick={openClassroom}
              className="w-full rounded-xl border border-border bg-surface hover:bg-canvas text-textPrimary py-2.5 px-4 text-xs font-medium shadow-2xs transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{copy.view}</span>
              <ExternalLink className="h-3.5 w-3.5 text-textTertiary" />
            </button>

            {/* Footnote Link */}
            <p className="text-center text-xs text-textTertiary font-normal">
              Need to change it?{" "}
              <button
                type="button"
                onClick={live ? openClassroom : handleResetToReady}
                className="text-textSecondary underline hover:text-textPrimary cursor-pointer font-normal"
              >
                {copy.unsubmit}
              </button>
            </p>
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
                  {live ? (fileName ? fileName + " is attached. Review it before turning in." : "Review the attached file before turning in.")
                    : "Your file reached Google Classroom, but the turn-in didn’t finish. Nothing was submitted yet."}
                </p>
              </div>
            </div>

            {/* Action Buttons: Try turning in again & Open in Classroom */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={live ? () => setReviewing(true) : handleStartTurnIn}
                className="w-full rounded-xl bg-primary hover:bg-primary-hover text-primary-text py-3 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
              >
                {live ? "Review and turn in" : "Try turning in again"}
              </button>
              <button
                type="button"
                onClick={openClassroom}
                className="w-full rounded-xl border border-border bg-surface hover:bg-canvas text-textPrimary py-2.5 px-4 text-xs sm:text-sm font-medium transition-colors cursor-pointer text-center"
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
                  {live ? live.error ?? copy.checkFallback
                    : "Classroom didn’t answer in time. Your work may or may not be turned in, so Kyu won’t show Turned in until Classroom confirms."}
                </p>
                {!live && <p className="text-[11px] text-warning/70 font-normal pt-1.5">
                  Last checked 9:16 PM · checking again automatically
                </p>}
              </div>
            </div>

            {/* Action Buttons: Check now + Open Classroom side by side */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={live ? () => void live.perform("refresh") : handleStartTurnIn}
                className="flex-1 rounded-xl bg-primary hover:bg-primary-hover text-primary-text py-2.5 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
              >
                Check now
              </button>
              <button
                type="button"
                onClick={openClassroom}
                className="flex-1 rounded-xl border border-border bg-surface hover:bg-canvas text-textPrimary py-2.5 px-4 text-xs sm:text-sm font-medium transition-colors cursor-pointer text-center"
              >
                {copy.openShort}
              </button>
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
                    : "Use the original classroom for this assignment. Personal progress stays in Kyu."}
              </p>
            </div>

            <button
              type="button"
              onClick={reconnect && live ? () => void live.perform("reconnect") : openClassroom}
              className="w-full rounded-xl bg-ink hover:bg-ink/90 text-surface py-3 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{reconnect ? copy.reconnectTitle : "Open in " + providerLabel}</span>
              <ExternalLink className="h-3.5 w-3.5 text-surface/70" />
            </button>

            <p className="text-center text-xs text-textTertiary font-normal">
              Marking it Done in Kyu is only your personal checklist.
            </p>
          </div>
        )}
      </div>

      {/* 2. Source Details Card (Clean, Flat & Borderless) */}
      <div className="rounded-xl bg-canvas p-5 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-textTertiary">
          Source Details
        </h4>
        <div className="divide-y divide-border text-xs">
          <div className="flex items-center justify-between py-2">
            <span className="text-textSecondary font-normal">Provider</span>
            <span className="font-semibold text-textPrimary">
              {providerLabel}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-textSecondary font-normal">Environment</span>
            <span className="font-semibold text-textPrimary">
              {live ? copy.environment : "Sample coursework"}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-textSecondary font-normal">Verification</span>
            <span className="font-semibold text-textPrimary">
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
