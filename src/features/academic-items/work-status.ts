import type { AcademicItem } from "./types";

const DATE_SUBMITTED_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** True only for student-authored personal tasks (manual progress is never allowed on LMS items). */
export function isPersonalTask(item: Pick<AcademicItem, "source" | "type">): boolean {
  return item.source === "personal" && item.type === "personal_task";
}

/** Canonical completion check distinguishing personal checklists from provider-verified submissions. */
export function isWorkItemDone(
  item: Pick<AcademicItem, "source" | "personalProgress" | "officialStatus" | "providerCompletion" | "simulated">
): boolean {
  if (item.source === "personal") {
    return item.personalProgress === "done";
  }
  if (item.source === "google_classroom" && item.providerCompletion) {
    return item.providerCompletion === "done";
  }
  if (item.source === "google_classroom" || item.source === "microsoft_teams") {
    return item.officialStatus === "submitted" || item.officialStatus === "returned";
  }
  if (item.source === "simulated_lms") {
    return (
      Boolean(item.simulated?.confirmedAt) &&
      (item.simulated?.state === "turned_in" || item.simulated?.state === "returned")
    );
  }
  return false;
}

/** Returns the truthful submission/completion timestamp for done items, or undefined otherwise. */
export function getWorkItemSubmittedAt(
  item: Pick<AcademicItem, "source" | "personalProgress" | "completedAt" | "officialStatus" | "providerCompletion" | "simulated" | "submittedAt">
): Date | undefined {
  if (item.source === "personal") {
    return item.personalProgress === "done" ? item.completedAt : undefined;
  }
  if (!isWorkItemDone(item)) return undefined;
  // Simulated Microsoft Teams receipts record when Kyu confirmed the turn-in by read-back.
  if (item.submittedAt) return item.submittedAt;
  return item.source === "simulated_lms" && item.simulated?.confirmedAt ? new Date(item.simulated.confirmedAt) : undefined;
}

/** Formats a valid submission Date in Manila time (e.g. "Aug 7, 2026"), or returns null. */
export function formatDateSubmitted(date: Date | undefined): string | null {
  if (!date || !Number.isFinite(date.getTime())) {
    return null;
  }
  return DATE_SUBMITTED_FORMATTER.format(date);
}
