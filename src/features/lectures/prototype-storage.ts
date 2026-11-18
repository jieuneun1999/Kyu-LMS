import { isObject } from "@/features/personal-tasks/contract";
import { isKnownFixtureLectureId } from "./fixtures";
import type { LectureBookmark } from "./types";

const STORAGE_PREFIX = "kyu.fixture.lecture.v1.";

export interface PrototypeLectureDraft {
  notes: string;
  bookmarks: LectureBookmark[];
  savedAtIso: string;
}

function isBookmark(value: unknown): value is LectureBookmark {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    (value.source === "NOTES" || value.source === "TRANSCRIPT" || value.source === "SIMULATED") &&
    typeof value.sourceLabel === "string" &&
    typeof value.text === "string"
  );
}

/**
 * Browser-only storage strictly for synthetic design fixture lectures.
 * Never used for real private student records, credentials, or Supabase state.
 */
export function loadFixtureLectureDraft(lectureId: string): PrototypeLectureDraft | null {
  if (typeof window === "undefined" || !isKnownFixtureLectureId(lectureId)) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + lectureId);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !isObject(parsed) ||
      typeof parsed.notes !== "string" ||
      typeof parsed.savedAtIso !== "string" ||
      !Array.isArray(parsed.bookmarks)
    ) {
      return null;
    }
    return {
      notes: parsed.notes,
      bookmarks: parsed.bookmarks.filter(isBookmark),
      savedAtIso: parsed.savedAtIso,
    };
  } catch {
    return null;
  }
}

export function saveFixtureLectureDraft(lectureId: string, draft: PrototypeLectureDraft): boolean {
  if (typeof window === "undefined" || !isKnownFixtureLectureId(lectureId)) return false;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + lectureId, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}
