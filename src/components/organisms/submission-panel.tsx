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

export type LedgerState =
  | "01_ready" // 01 Ready: Choose a file (empty dropzone)
  | "02_file_selected" // 02 File selected: Attached file, checks, Submit button
  | "03_review" // 03 Review: Summary list (File, Goes to, Account) + Turn in now
  | "04_turning_in" // 04 Turning in: 4 progressive animated sub-tasks
  | "05_receipt" // 05 Verified receipt: Confirmed by read-back, tabular record
  | "06_attached_not_turned_in" // 06 Attached, not turned in: Needs attention, amber callout
  | "07_couldnt_confirm" // 07 Couldn't confirm: Not confirmed, clock icon, Check now
  | "08_not_eligible"; // 08 Not eligible: Submit in Classroom, no track, flat instruction

interface SubmissionPanelProps {
  item: AcademicItem;
  capability?: SubmissionCapability;
  className?: string;
  defaultMockState?: "connected" | "disconnected";
}

function determineInitialState(item: AcademicItem): LedgerState {
  // Phase 1 persistent bindings:
  // 1. OOP201: State 08 (Not eligible / Submit in Classroom)
  if (
    item.id === "demo-oop-201" ||
    item.id === "demo-web-101" ||
    item.courseCode === "OOP201" ||
    item.source === "imported" ||
    item.source === "personal"
  ) {
    return "08_not_eligible";
  }
  // 2. PM101: State 07 (Couldn't confirm)
  if (
    item.id === "demo-pm-101" ||
    item.id === "demo-se-101" ||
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
  // 5. NET101: State 01 (Normal/Default submission state - no file attached yet)
  if (item.id === "demo-net-101" || item.courseCode === "NET101") {
    return "01_ready";
  }
  return "01_ready";
}

export function SubmissionPanel({
  item,
  capability,
  className,
}: SubmissionPanelProps) {
  const [step, setStep] = useState<LedgerState>(() =>
    determineInitialState(item)
  );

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
  const [subTaskStep, setSubTaskStep] = useState<number>(1);

  // Receipt & verification data
  const [receiptData, setReceiptData] = useState<{
    timestamp: Date;
    receiptId: string;
  }>({
    timestamp: new Date(),
    receiptId: "Cg4ODk…Mz7",
  });

  // Animated progression through the 4 sub-tasks when in "04_turning_in" state
  useEffect(() => {
    if (step !== "04_turning_in") return;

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
  }, [step]);

  // Handle starting turn-in process
  const handleStartTurnIn = () => {
    setSubTaskStep(1);
    setStep("04_turning_in");
  };

  // Handle file selection / drop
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
      setFiles([newFile]);
      setStep("02_file_selected");
    }
  };

  const handleRemoveFile = () => {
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
  const dueFormatted = item.dueAt ? format(item.dueAt, "EEE, MMM d") : "Wed, Oct 28";
  const courseCodeFormatted = isIM ? "Information Management" : item.courseName;

  return (
    <div className={cn("space-y-4", className)}>
      {/* ============================================================== */}
      {/* 1. MAIN "DIRECTION A: LEDGER" CARD CONTAINER                   */}
      {/* ============================================================== */}
      <div className="rounded-2xl border border-slate-100/90 bg-white p-6 shadow-xl shadow-slate-200/60 transition-all">
        {/* Top Header: Title, Provider context, and Status Pill */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">
              Official submission
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 font-normal">
              {step === "05_receipt"
                ? "Google Classroom · verified by read-back"
                : step === "07_couldnt_confirm"
                ? "Google Classroom · waiting on Classroom"
                : step === "08_not_eligible"
                ? "Google Classroom · submit there"
                : "Google Classroom · not yet verified"}
            </p>
          </div>

          {/* Dynamic Solid Status Pill per Reference PDF */}
          {step === "05_receipt" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5E9] px-2.5 py-0.5 text-xs font-medium text-[#1B5E20]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2E7D32]" />
              <span>Turned in</span>
            </span>
          ) : step === "06_attached_not_turned_in" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-medium text-[#92400E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              <span>Needs attention</span>
            </span>
          ) : step === "07_couldnt_confirm" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-medium text-orange-800">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-600" />
              <span>Not confirmed</span>
            </span>
          ) : step === "08_not_eligible" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-600" />
              <span>Submit in Classroom</span>
            </span>
          ) : step === "04_turning_in" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-pulse" />
              <span>Turning in</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
              <span>Not submitted</span>
            </span>
          )}
        </div>

        {/* Assignment Info Banner (Directly under header) */}
        <div className="mt-4 rounded-xl bg-slate-50/80 p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-slate-900 truncate">
              {item.title}
            </h4>
            <p className="text-[11px] text-slate-500 font-normal mt-0.5 truncate">
              {step === "07_couldnt_confirm" || item.id === "demo-pm-101" || item.id === "demo-se-101"
                ? "Project Management · Google Classroom · Demo"
                : step === "08_not_eligible" || item.id === "demo-oop-201" || item.id === "demo-web-101"
                ? "Object Oriented Programming · Google Classroom · Demo"
                : `${courseCodeFormatted} · Due ${dueFormatted}`}
            </p>
          </div>

          {step === "05_receipt" ? (
            <span className="inline-flex items-center rounded-md bg-[#E8F5E9] px-2 py-0.5 text-[11px] font-medium text-[#1B5E20] shrink-0">
              On time
            </span>
          ) : (
            <span className="inline-flex items-center rounded-md bg-white border border-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-700 shrink-0 shadow-2xs">
              4 days left
            </span>
          )}
        </div>

        {/* ============================================================== */}
        {/* THE 4-STEP TRACK (Omitted completely in State 08 Not Eligible)  */}
        {/* ============================================================== */}
        {step !== "08_not_eligible" && (
          <div className="mt-5 grid grid-cols-4 gap-2">
            {trackLabels.map((t) => {
              // Track coloring logic per exact state
              let barColor = "bg-slate-200";
              let labelClass = "text-slate-400 font-normal";

              if (step === "05_receipt") {
                barColor = "bg-[#166534]";
                labelClass = "text-slate-500 font-normal";
              } else if (step === "06_attached_not_turned_in") {
                if (t.num === 1) barColor = "bg-[#1D4ED8]";
                if (t.num === 2) {
                  barColor = "bg-[#D97706]";
                  labelClass = "text-[#D97706] font-semibold";
                }
              } else if (step === "07_couldnt_confirm") {
                if (t.num === 1 || t.num === 2) barColor = "bg-[#1D4ED8]";
                if (t.num === 3) {
                  barColor = "bg-[#EA580C]";
                  labelClass = "text-[#EA580C] font-semibold";
                }
              } else if (step === "01_ready" || step === "02_file_selected") {
                if (t.num === 1) {
                  barColor = "bg-[#1D4ED8]";
                  labelClass = "text-slate-900 font-bold";
                }
              } else if (step === "03_review") {
                if (t.num === 1) barColor = "bg-[#1D4ED8]";
                if (t.num === 2) {
                  barColor = "bg-[#1D4ED8]";
                  labelClass = "text-slate-900 font-bold";
                }
              } else if (step === "04_turning_in") {
                if (t.num === 1 || t.num === 2) barColor = "bg-[#1D4ED8]";
                if (t.num === 3) {
                  barColor = "bg-[#1D4ED8] animate-pulse";
                  labelClass = "text-slate-900 font-bold";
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
        <div className="my-5 border-t border-slate-100" />

        {/* ============================================================== */}
        {/* STATE 01: READY (Choose a file dropzone)                       */}
        {/* ============================================================== */}
        {step === "01_ready" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200/90 bg-slate-50/50 p-7 text-center hover:bg-slate-50 transition-colors cursor-pointer group">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-[#1D4ED8] group-hover:scale-105 transition-transform mb-2">
                <Upload className="h-4.5 w-4.5" />
              </div>
              <span className="text-xs font-bold text-slate-800">
                Choose a file
              </span>
              <span className="text-[11px] text-slate-400 font-normal mt-0.5">
                PDF or DOCX · type and size limits come from Classroom
              </span>
              <input
                type="file"
                onChange={handleFileDrop}
                className="sr-only"
                accept=".pdf,.docx,.xlsx"
              />
            </label>

            <button
              type="button"
              disabled
              className="w-full rounded-xl bg-slate-100 py-3 px-4 text-xs sm:text-sm font-semibold text-slate-400 cursor-not-allowed text-center transition-all"
            >
              Submit to Google Classroom
            </button>

            <div className="text-center">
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
                className="text-xs font-normal text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Use sample student file
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 02: FILE SELECTED                                        */}
        {/* ============================================================== */}
        {step === "02_file_selected" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            {/* File Container Row */}
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5 shadow-2xs">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600 font-extrabold text-[10px] tracking-wider uppercase">
                  PDF
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-slate-900 block truncate">
                    {files[0]?.name || defaultFileName}
                  </span>
                  <span className="text-[11px] text-slate-400 font-normal block mt-0.5">
                    412 KB · ready, not uploaded yet
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRemoveFile}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors cursor-pointer"
                title="Remove file"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Validation checks */}
            <div className="flex items-center gap-4 text-[11px] text-slate-600 font-normal px-1">
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                <span>File type allowed</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                <span>Within size limit</span>
              </span>
            </div>

            {/* Primary Action Button */}
            <div>
              <button
                type="button"
                onClick={() => setStep("03_review")}
                className="w-full rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white py-3 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
              >
                Submit to Google Classroom
              </button>
              <p className="mt-2 text-center text-[11px] text-slate-400 font-normal">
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
            <h4 className="text-sm font-bold text-slate-900">
              Review before you turn in
            </h4>

            {/* Summary List */}
            <div className="rounded-xl bg-slate-50/80 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-normal">File</span>
                <span className="font-semibold text-slate-900 truncate max-w-[200px]">
                  {files[0]?.name || defaultFileName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-normal">Goes to</span>
                <span className="font-semibold text-slate-900">
                  Google Classroom
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-normal">Account</span>
                <span className="font-mono text-[11px] text-slate-800 font-normal">
                  Google test account a••••@gmail.com
                </span>
              </div>
            </div>

            {/* Information Callout */}
            <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 leading-relaxed font-normal">
              <Info className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
              <p>
                Turning in makes this your official submission in Google Classroom.
                To change it later, unsubmit in Classroom.
              </p>
            </div>

            {/* Action Buttons: Back + Turn in now */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep("02_file_selected")}
                className="w-1/3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 px-3 text-xs sm:text-sm font-medium transition-all active:scale-[0.98] cursor-pointer text-center"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleStartTurnIn}
                className="flex-1 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white py-2.5 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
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
                    <div className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </div>
                  ) : (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-[#1D4ED8]" />
                  )}
                </div>
                <div>
                  <h5 className="text-xs font-semibold text-slate-900 leading-tight">
                    Uploading to your Google Drive
                  </h5>
                  <p className="text-[11px] text-slate-400 font-normal mt-0.5">
                    a copy Classroom can see
                  </p>
                </div>
              </div>

              {/* Sub-task 2 */}
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {subTaskStep > 2 ? (
                    <div className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </div>
                  ) : subTaskStep === 2 ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-[#1D4ED8]" />
                  ) : (
                    <span className="block h-4.5 w-4.5 rounded-full border border-slate-200 bg-slate-100" />
                  )}
                </div>
                <div>
                  <h5
                    className={cn(
                      "text-xs leading-tight transition-colors",
                      subTaskStep >= 2
                        ? "font-semibold text-slate-900"
                        : "font-normal text-slate-400"
                    )}
                  >
                    Attaching to the assignment
                  </h5>
                  <p className="text-[11px] text-slate-400 font-normal mt-0.5">
                    your submission in Classroom
                  </p>
                </div>
              </div>

              {/* Sub-task 3 */}
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {subTaskStep > 3 ? (
                    <div className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </div>
                  ) : subTaskStep === 3 ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-[#1D4ED8]" />
                  ) : (
                    <span className="block h-4.5 w-4.5 rounded-full border border-slate-200 bg-slate-100" />
                  )}
                </div>
                <div>
                  <h5
                    className={cn(
                      "text-xs leading-tight transition-colors",
                      subTaskStep >= 3
                        ? "font-semibold text-slate-900"
                        : "font-normal text-slate-400"
                    )}
                  >
                    Turning in
                  </h5>
                  <p className="text-[11px] text-slate-400 font-normal mt-0.5">
                    official turn-in request
                  </p>
                </div>
              </div>

              {/* Sub-task 4 */}
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {subTaskStep >= 4 ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-[#1D4ED8]" />
                  ) : (
                    <span className="block h-4.5 w-4.5 rounded-full border border-slate-200 bg-slate-100" />
                  )}
                </div>
                <div>
                  <h5
                    className={cn(
                      "text-xs leading-tight transition-colors",
                      subTaskStep >= 4
                        ? "font-semibold text-slate-900"
                        : "font-normal text-slate-400"
                    )}
                  >
                    Confirming with Classroom
                  </h5>
                  <p className="text-[11px] text-slate-400 font-normal mt-0.5">
                    reading the status back
                  </p>
                </div>
              </div>
            </div>

            <p className="text-center text-[11px] text-slate-400 font-normal">
              You can leave this page. Kyu won’t turn it in twice.
            </p>

            <button
              type="button"
              disabled
              className="w-full rounded-xl bg-slate-100 text-slate-400 py-3 px-4 text-xs font-medium cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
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
            <div className="flex items-start gap-3 rounded-xl bg-[#E8F5E9]/60 p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-500 text-white shadow-xs p-1.5">
                <Check className="h-4.5 w-4.5 stroke-[2.5]" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-[#1B5E20]">Turned in</h4>
                <p className="text-xs text-[#2E7D32] font-normal">
                  Confirmed by reading it back from Google Classroom
                </p>
              </div>
            </div>

            {/* Tabular Ledger Record */}
            <div className="divide-y divide-slate-100 rounded-xl bg-slate-50/80 p-3.5 text-xs">
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-500 font-normal">Turned in</span>
                <span className="font-semibold text-slate-900">
                  {format(receiptData.timestamp, "EEE, MMM d · h:mm a")}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-500 font-normal">Timing</span>
                <span className="font-normal text-slate-800">On time</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-500 font-normal">File</span>
                <span className="font-normal text-slate-800 truncate max-w-[190px]">
                  {files[0]?.name || defaultFileName}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-500 font-normal">Classroom ID</span>
                <span className="font-mono text-slate-800 font-normal">
                  {receiptData.receiptId}
                </span>
              </div>
            </div>

            {/* Action Button: View in Google Classroom */}
            <button
              type="button"
              onClick={() =>
                window.open(
                  capability?.originalLmsUrl || "https://classroom.google.com",
                  "_blank"
                )
              }
              className="w-full rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 py-2.5 px-4 text-xs font-medium shadow-2xs transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>View in Google Classroom</span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {/* Footnote Link */}
            <p className="text-center text-xs text-slate-400 font-normal">
              Need to change it?{" "}
              <button
                type="button"
                onClick={handleResetToReady}
                className="text-slate-600 underline hover:text-slate-900 cursor-pointer font-normal"
              >
                Unsubmit in Classroom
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
            <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <AlertTriangle className="h-4.5 w-4.5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-amber-900">
                  Attached, but not turned in
                </h4>
                <p className="text-xs text-amber-800 font-normal leading-relaxed">
                  Your file reached Google Classroom, but the turn-in didn’t finish.
                  Nothing was submitted yet.
                </p>
              </div>
            </div>

            {/* Action Buttons: Try turning in again & Open in Classroom */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleStartTurnIn}
                className="w-full rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white py-3 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
              >
                Try turning in again
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(
                    capability?.originalLmsUrl || "https://classroom.google.com",
                    "_blank"
                  )
                }
                className="w-full rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 py-2.5 px-4 text-xs sm:text-sm font-medium transition-colors cursor-pointer text-center"
              >
                Open in Google Classroom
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
            <div className="flex items-start gap-3 rounded-xl bg-orange-50/80 p-3.5 shadow-2xs">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-800 shadow-2xs">
                <Clock className="h-4.5 w-4.5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-orange-950">
                  We can’t confirm it yet
                </h4>
                <p className="text-xs text-orange-900/80 font-normal leading-relaxed">
                  Classroom didn’t answer in time. Your work may or may not be
                  turned in, so Kyu won’t show Turned in until Classroom confirms.
                </p>
                <p className="text-[11px] text-orange-700/70 font-normal pt-1.5">
                  Last checked 9:16 PM · checking again automatically
                </p>
              </div>
            </div>

            {/* Action Buttons: Check now + Open Classroom side by side */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleStartTurnIn}
                className="flex-1 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white py-2.5 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer text-center"
              >
                Check now
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(
                    capability?.originalLmsUrl || "https://classroom.google.com",
                    "_blank"
                  )
                }
                className="flex-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 py-2.5 px-4 text-xs sm:text-sm font-medium transition-colors cursor-pointer text-center"
              >
                Open Classroom
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* STATE 08: NOT ELIGIBLE (Graphite Tone, Flat Instruction Text)  */}
        {/* ============================================================== */}
        {step === "08_not_eligible" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200 ease-out">
            <div className="rounded-xl bg-slate-50 p-4 space-y-1.5 shadow-2xs">
              <h4 className="text-sm font-bold text-slate-900">
                Turn this in on Google Classroom
              </h4>
              <p className="text-xs text-slate-600 font-normal leading-relaxed">
                This assignment wasn’t created through Kyu, so Google only allows
                turning it in from Classroom. Kyu shows the official status once it
                can read it.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                window.open(
                  capability?.originalLmsUrl || "https://classroom.google.com",
                  "_blank"
                )
              }
              className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-3 px-4 text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Open in Google Classroom</span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </button>

            <p className="text-center text-xs text-slate-400 font-normal">
              Marking it Done in Kyu is only your personal checklist.
            </p>
          </div>
        )}
      </div>

      {/* 2. Source Details Card (Clean, Flat & Borderless) */}
      <div className="rounded-xl bg-slate-50 p-5 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Source Details
        </h4>
        <div className="divide-y divide-slate-100 text-xs">
          <div className="flex items-center justify-between py-2">
            <span className="text-slate-500 font-normal">Provider</span>
            <span className="font-semibold text-slate-900">
              Google Classroom
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-slate-500 font-normal">Environment</span>
            <span className="font-semibold text-slate-900">
              Add-on test (Draft)
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-slate-500 font-normal">Verification</span>
            <span className="font-semibold text-slate-900">
              {step === "05_receipt"
                ? "Authoritative read-back"
                : "Pending turn-in"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
