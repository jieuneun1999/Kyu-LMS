"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import {
  SoftCloseIcon,
  SoftExternalLinkIcon,
  SoftPaperclipIcon,
  SourceBrandBadge,
} from "@/components/atoms";
import { sourceLabel } from "@/features/academic-items/provider-label";
import {
  teacherReviewLabel,
  type TeacherSubmissionRecord,
  type TeacherSubmissionStatus,
} from "@/features/teaching/workspace-data";
import { cn } from "@/lib/utils";
import { returnedWithoutGrade } from "@/features/teaching/grades-client";

const STATUS_BADGE: Record<TeacherSubmissionStatus, { label: string; className: string }> = {
  submitted: {
    label: "Submitted",
    className: "border-info-border bg-info-bg text-info",
  },
  graded: {
    label: "Graded",
    className: "border-success-border bg-success-bg text-success",
  },
  not_submitted: {
    label: "Not submitted",
    className: "border-border bg-button-secondary text-textSecondary",
  },
};

export function SubmissionStatusBadge({ status }: { status: TeacherSubmissionStatus }) {
  const meta = STATUS_BADGE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

/**
 * Submission inspector. With `onSendGrade` (a Kyu-posted Classroom assignment the teacher may grade) it publishes a
 * score and returns the work; otherwise review and grading stay in the source LMS.
 */
export function SubmissionDetailDrawer({
  submission,
  onClose,
  maxPoints = null,
  onSendGrade,
}: {
  submission: TeacherSubmissionRecord | null;
  onClose: () => void;
  maxPoints?: number | null;
  onSendGrade?: (grade: number) => Promise<void>;
}) {

  useEffect(() => {
    if (!submission) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [submission, onClose]);

  if (!submission) return null;

  const providerName = sourceLabel(submission.provider);
  const reviewCta = teacherReviewLabel(submission.provider, "submission");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="submission-detail-heading"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/30 backdrop-blur-xs md:items-stretch md:justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex w-full max-h-[88dvh] flex-col rounded-t-3xl border border-border bg-surface shadow-2xl md:h-full md:max-h-none md:max-w-md md:rounded-none md:rounded-l-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4 bg-canvas/50">
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-textTertiary">
              {onSendGrade ? "Submission details" : "Read-only submission details"}
            </p>
            <h2
              id="submission-detail-heading"
              className="text-base font-bold text-textPrimary truncate"
            >
              {submission.studentName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close submission details"
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-textSecondary hover:bg-canvas hover:text-textPrimary cursor-pointer"
          >
            <SoftCloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-5 text-xs">
          <dl className="divide-y divide-border/60 rounded-2xl border border-border bg-canvas/40">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-textSecondary">Status</dt>
              <dd className="text-right">
                <SubmissionStatusBadge status={submission.status} />
                {returnedWithoutGrade(submission) && (
                  <p className="mt-1 text-[11px] text-textTertiary">Returned without grade</p>
                )}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3 px-4 py-3">
              <dt className="text-textSecondary shrink-0">Activity</dt>
              <dd className="font-semibold text-textPrimary text-right break-words">
                {submission.activityTitle}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-textSecondary">Classroom</dt>
              <dd className="font-semibold text-textPrimary">
                {submission.courseCode} · {submission.courseName}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-textSecondary">Submitted</dt>
              <dd className="font-medium text-textPrimary">
                {submission.submittedAt
                  ? format(submission.submittedAt, "MMM d, yyyy · h:mm a")
                  : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-textSecondary">Source LMS</dt>
              <dd className="inline-flex items-center gap-2 font-medium text-textPrimary">
                <SourceBrandBadge
                  source={submission.provider}
                  size="xs"
                  className="h-6 w-6 rounded-md bg-white p-0.5"
                />
                <span>{providerName}</span>
              </dd>
            </div>
            {typeof submission.assignedGrade === "number" && (
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <dt className="text-textSecondary">Synced grade</dt>
                <dd className="font-bold text-textPrimary">
                  {submission.assignedGrade}
                  {typeof submission.maxPoints === "number" ? ` / ${submission.maxPoints}` : ""}
                </dd>
              </div>
            )}
          </dl>

          {/* Attachments */}
          <div className="space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-textSecondary">
              Attached files
            </h3>
            {submission.attachments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-3.5 text-textTertiary">
                No file attachments synced for this submission.
              </p>
            ) : (
              <ul className="space-y-2">
                {submission.attachments.map((att, idx) => (
                  <li
                    key={`${submission.id}-att-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas/50 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <SoftPaperclipIcon className="h-3.5 w-3.5 shrink-0 text-textSecondary" />
                      <span className="truncate font-medium text-textPrimary">{att.title}</span>
                    </div>
                    {att.url && (
                      <a
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-link hover:underline shrink-0"
                      >
                        <span>Open</span>
                        <SoftExternalLinkIcon className="h-3 w-3" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {onSendGrade ? (
            <SendGradeForm key={submission.id} providerName={providerName} maxPoints={maxPoints} onSendGrade={onSendGrade} />
          ) : (
            <p className="text-[11px] leading-relaxed text-textTertiary">
              Official review and grading take place in {providerName}.
            </p>
          )}
        </div>

        {/* Footer Primary Review CTA */}
        {submission.reviewUrl && (
          <div className="border-t border-border bg-surface p-4">
            <a
              href={submission.reviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover transition-colors"
            >
              <span>{reviewCta}</span>
              <SoftExternalLinkIcon className="h-3.5 w-3.5 shrink-0" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function SendGradeForm({ providerName, maxPoints, onSendGrade }: {
  providerName: string; maxPoints: number | null; onSendGrade: (grade: number) => Promise<void>;
}) {
  const [grade, setGrade] = useState("");
  const [sending, setSending] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <p role="status" className="rounded-xl bg-success-bg p-3 font-semibold text-success">
        Grade sent. {providerName} confirmed the grade and returned the work.
      </p>
    );
  }
  return (
    <form
      className="space-y-2.5 rounded-2xl border border-border bg-canvas/40 p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const value = Number(grade);
        if (grade.trim() === "" || !Number.isFinite(value) || value < 0 || (maxPoints !== null && value > maxPoints)) {
          setGradeError(maxPoints !== null ? `Enter a score from 0 to ${maxPoints}.` : "Enter a score of 0 or more.");
          return;
        }
        setSending(true);
        setGradeError(null);
        try {
          await onSendGrade(Number(value.toFixed(2)));
          setSent(true);
        } catch (failure) {
          setGradeError(failure instanceof Error ? failure.message : "The grade could not be sent. Check the submission and try again.");
        } finally {
          setSending(false);
        }
      }}
    >
      <label htmlFor="teacher-grade" className="block text-[11px] font-bold uppercase tracking-wider text-textSecondary">
        Grade
      </label>
      <div className="flex items-center gap-2">
        <input
          id="teacher-grade"
          type="number"
          inputMode="decimal"
          min={0}
          max={maxPoints ?? undefined}
          step="0.01"
          required
          value={grade}
          onChange={(event) => setGrade(event.target.value)}
          disabled={sending}
          aria-invalid={!!gradeError}
          aria-describedby={gradeError ? "teacher-grade-error" : undefined}
          className="min-h-[44px] w-28 rounded-xl border border-border bg-surface px-3 py-2 text-base sm:text-sm text-textPrimary focus:border-accent-primary focus:outline-hidden focus:ring-2 focus:ring-focus-ring/15"
        />
        {maxPoints !== null && <span className="text-textSecondary">/ {maxPoints}</span>}
      </div>
      {gradeError && <p id="teacher-grade-error" role="alert" className="text-danger">{gradeError}</p>}
      <button
        type="submit"
        disabled={sending}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover disabled:opacity-50 transition-colors cursor-pointer"
      >
        {sending ? "Sending grade…" : "Send grade"}
      </button>
      <p className="text-[11px] leading-relaxed text-textTertiary">
        Publishes the grade and returns the work in {providerName}. Add written feedback in {providerName}.
      </p>
    </form>
  );
}
