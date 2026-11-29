import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";
import type { AcademicItem } from "./types";

const LABELS: Record<string, string> = {
  google_classroom: "Google Classroom",
  microsoft_teams: "Microsoft Teams",
  simulated_lms: SIMULATED_LABEL,
  personal: "Personal task",
  imported: "Imported",
};

/** One place for provider names, so a simulated source can never fall through to a real vendor's name. */
export function sourceLabel(source: string | undefined, fallback = "Personal task") {
  return (source && LABELS[source]) || fallback;
}

const WORK_TYPE_LABELS: Record<string, string> = {
  SHORT_ANSWER_QUESTION: "Short-answer question",
  MULTIPLE_CHOICE_QUESTION: "Multiple-choice question",
};

/** What kind of coursework an item is, as Classroom defines it. A Forms attachment marks a quiz assignment. */
export function workKindLabel(item: Pick<AcademicItem, "source" | "type" | "workType" | "attachments">) {
  if (item.source === "personal") return "Personal task";
  if (item.workType && WORK_TYPE_LABELS[item.workType]) return WORK_TYPE_LABELS[item.workType];
  if (item.attachments?.some((attachment) => attachment.kind === "form")) return "Quiz assignment";
  return item.type === "activity" ? "Activity" : "Assignment";
}

type WorkSubmissionStatus ={ label: string; tone: "personal" | "submitted" | "assigned" | "muted" };

export function workSubmissionStatus(
  item: Pick<AcademicItem, "source" | "stale" | "officialStatus" | "lastVerifiedAt" | "simulated">,
): WorkSubmissionStatus {
  if (item.source === "personal") return { label: "Personal", tone: "personal" };
  if (item.stale) return { label: "Saved · may be stale", tone: "muted" };

  if (item.source === "simulated_lms") {
    const observation = item.simulated;
    if (observation?.state === "assigned" && observation.verifiedAt) {
      return { label: "Not submitted", tone: "assigned" };
    }
    if (observation?.confirmedAt) {
      if (observation.state === "turned_in") return { label: "Submitted to Simulated Microsoft Teams", tone: "submitted" };
      if (observation.state === "returned") return { label: "Returned in Simulated Microsoft Teams", tone: "muted" };
    }
  }

  if (item.source === "google_classroom") {
    if (item.lastVerifiedAt) {
      if (item.officialStatus === "not_submitted") return { label: "Not submitted", tone: "assigned" };
      if (item.officialStatus === "submitted") return { label: "Submitted", tone: "submitted" };
      if (item.officialStatus === "returned") return { label: "Returned", tone: "muted" };
    }
    return { label: "Open in Classroom", tone: "muted" };
  }

  return { label: "Status unverified", tone: "muted" };
}
