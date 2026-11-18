import type {
  LectureBookmark,
  LectureSessionPhase,
  LectureSummaryRef,
  TranscriptAvailability,
} from "./types";

export interface LineRange {
  start: number;
  end: number;
  text: string;
}

export function getLineAtCaret(text: string, caret: number | null): LineRange | null {
  if (caret === null || caret < 0 || caret > text.length) return null;
  const start = text.lastIndexOf("\n", Math.max(0, caret - 1)) + 1;
  const nextNewline = text.indexOf("\n", caret);
  const end = nextNewline < 0 ? text.length : nextNewline;
  return { start, end, text: text.slice(start, end) };
}

export function toggleBulletAtLine(text: string, caret: number | null): { next: string; caret: number } | null {
  const line = getLineAtCaret(text, caret);
  if (!line) return null;
  const hasBullet = /^•\s/.test(line.text);
  const updatedLine = hasBullet ? line.text.replace(/^•\s/, "") : `• ${line.text}`;
  const delta = updatedLine.length - line.text.length;
  const safeCaret = caret ?? line.start;
  return {
    next: text.slice(0, line.start) + updatedLine + text.slice(line.end),
    caret: Math.max(line.start, safeCaret + delta),
  };
}

export function insertTimestampAtCaret(
  text: string,
  caret: number | null,
  formattedTime: string
): { next: string; caret: number } {
  const position = caret === null || caret < 0 || caret > text.length ? text.length : caret;
  const stamp = `[${formattedTime}] `;
  return {
    next: text.slice(0, position) + stamp + text.slice(position),
    caret: position + stamp.length,
  };
}

export function toggleBookmarkItem(
  list: LectureBookmark[],
  candidate: LectureBookmark
): { next: LectureBookmark[]; added: boolean } {
  const exists = list.some((b) => b.id === candidate.id);
  if (exists) {
    return { next: list.filter((b) => b.id !== candidate.id), added: false };
  }
  return { next: [...list, candidate], added: true };
}

export interface DerivedCompanionMetadata {
  transcriptLabel: string;
  eligibilityLabel: string;
  eligibilityAllowed: boolean;
  showSummaryBody: boolean;
  summaryNotesOnly: boolean;
  summaryPreparedDemo: boolean;
  summaryWaitLoading: boolean;
  summaryEmptyBefore: boolean;
  summaryPillLabel: string;
  summaryPillTone: "info" | "warn";
  summarySourcesDesktop: string;
  summarySourcesMobile: string;
  sideStatusLabel: string;
  sideStatusTone: "neutral" | "info" | "success" | "warning";
  sideStatusText: string;
  summaryReferences: LectureSummaryRef[];
  aiEligibilityNote: string;
}

export function deriveCompanionMetadata(
  phase: LectureSessionPhase,
  transcriptState: TranscriptAvailability,
  courseCode: string
): DerivedCompanionMetadata {
  const isBefore = phase === "scheduled";
  const isAfter = phase === "ended";

  const transcriptLabel = isBefore
    ? "After the lecture"
    : {
        available: "Available",
        unavailable: "Unavailable",
        permission_required: "Access required",
        processing: "Processing",
        simulated: "Simulated demo",
        not_yet: "After the lecture",
      }[transcriptState];

  const eligibility = isBefore
    ? { label: "Not available yet", allowed: false }
    : {
        available: { label: "Approved for study use", allowed: true },
        unavailable: { label: "None for this lecture", allowed: false },
        permission_required: { label: "Not accessible", allowed: false },
        processing: { label: "Not ready", allowed: false },
        simulated: { label: "Not sent — simulated", allowed: false },
        not_yet: { label: "Not available yet", allowed: false },
      }[transcriptState];

  const showSummaryBody = isAfter && transcriptState !== "processing" && transcriptState !== "not_yet";
  const summaryNotesOnly = isAfter && (transcriptState === "unavailable" || transcriptState === "permission_required");
  const summaryPreparedDemo = isAfter && transcriptState === "simulated";

  const summaryReferences: LectureSummaryRef[] = [];
  if (isAfter && transcriptState === "available") {
    summaryReferences.push(
      { tag: "00:04:12", text: "Transcript — CIDR and the /27 mask" },
      { tag: "00:18:47", text: "Transcript — routing between VLANs" }
    );
  }
  if (isAfter && transcriptState === "simulated") {
    summaryReferences.push({ tag: "+00:15", text: "Simulated segment — /26 host count" });
  }
  summaryReferences.push(
    { tag: "NOTES", text: "Your notes — 4 bullet points" },
    { tag: "FILE", text: "Course material — Subnetting Practice Set" }
  );

  const sideStatus = isBefore
    ? {
        label: "After lecture",
        tone: "neutral" as const,
        text: "Ask questions about your prep notes now. A study summary can be made after the lecture.",
      }
    : transcriptState === "processing"
    ? {
        label: "Waiting",
        tone: "info" as const,
        text: "The transcript is still being checked. Kyu can use your notes meanwhile.",
      }
    : transcriptState === "simulated"
    ? {
        label: "Prepared",
        tone: "warning" as const,
        text: "A prepared demo summary is available for this simulated lecture.",
      }
    : summaryNotesOnly
    ? {
        label: "Notes only",
        tone: "success" as const,
        text: "A summary of your notes is ready. No transcript was used.",
      }
    : {
        label: "Ready",
        tone: "success" as const,
        text: "A study summary of your notes and the authorized transcript is ready.",
      };

  return {
    transcriptLabel,
    eligibilityLabel: eligibility.label,
    eligibilityAllowed: eligibility.allowed,
    showSummaryBody,
    summaryNotesOnly,
    summaryPreparedDemo,
    summaryWaitLoading: isAfter && transcriptState === "processing",
    summaryEmptyBefore: isBefore || (isAfter && transcriptState === "not_yet"),
    summaryPillLabel: summaryPreparedDemo ? "Prepared demo summary" : "AI study summary",
    summaryPillTone: summaryPreparedDemo ? "warn" : "info",
    summarySourcesDesktop: summaryPreparedDemo
      ? "Not AI-generated"
      : summaryNotesOnly
      ? "Sources: your notes, course materials"
      : "Sources: notes, authorized transcript, materials",
    summarySourcesMobile: summaryPreparedDemo
      ? "not AI-generated"
      : summaryNotesOnly
      ? "notes + materials"
      : "notes, transcript, materials",
    sideStatusLabel: sideStatus.label,
    sideStatusTone: sideStatus.tone,
    sideStatusText: sideStatus.text,
    summaryReferences,
    aiEligibilityNote: `Uses indexed ${courseCode} PDFs now. Lecture notes & transcript grounding require Lecture Companion backend integration.`,
  };
}
