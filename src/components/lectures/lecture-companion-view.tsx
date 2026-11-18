"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  SoftAlertCircleIcon,
  SoftCheckIcon,
  SoftChevronLeftIcon,
} from "@/components/atoms";
import { PageContainer } from "@/components/layouts/page-container";
import {
  deriveCompanionMetadata,
  getLineAtCaret,
  insertTimestampAtCaret,
  toggleBookmarkItem,
  toggleBulletAtLine,
} from "@/features/lectures/companion-logic";
import {
  FIXTURE_DEFAULT_BOOKMARKS,
  FIXTURE_NOTES_DEFAULT,
  FIXTURE_SIMULATED_SEGMENTS,
  getLectureFixture,
} from "@/features/lectures/fixtures";
import {
  loadFixtureLectureDraft,
  saveFixtureLectureDraft,
} from "@/features/lectures/prototype-storage";
import type {
  CompanionView,
  LectureBookmark,
  LectureSession,
  LectureSessionPhase,
  SaveState,
  TranscriptAvailability,
} from "@/features/lectures/types";
import type { Course } from "@/features/courses/types";
import { getPastelScheme } from "@/lib/course-pastels";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { useUIStore } from "@/stores/ui-store";
import { LectureHeader } from "./lecture-header";
import { LectureNotesEditor } from "./lecture-notes-editor";
import { LectureSideRail } from "./lecture-side-rail";
import { LectureSummary } from "./lecture-summary";
import { LectureTranscript } from "./lecture-transcript";

interface LectureCompanionViewProps {
  courseId: string;
  lectureId: string;
}

function formatClockTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function defaultFixtureSavedTime(): Date {
  const d = new Date();
  d.setHours(9, 41, 0, 0);
  return d;
}

export function LectureCompanionView({
  courseId,
  lectureId,
}: LectureCompanionViewProps) {
  const { courses } = useAcademicStore();
  const course = courses.find((c) => c.id === courseId);
  const lecture = useMemo(
    () => (course ? getLectureFixture(course, lectureId) : null),
    [course, lectureId]
  );

  if (!course || !lecture) {
    return (
      <PageContainer className="py-16 text-center space-y-3">
        <h1 className="text-base font-bold text-ink">Lecture not found</h1>
        <p className="text-xs text-muted">
          The requested lecture record is not available for this course.
        </p>
        <Link
          href={course ? `/courses/${course.id}?tab=lectures` : "/courses"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-link hover:underline"
        >
          <SoftChevronLeftIcon className="h-3.5 w-3.5" />
          <span>Return to Lectures</span>
        </Link>
      </PageContainer>
    );
  }

  return <LectureCompanionWorkspace key={lecture.id} course={course} lecture={lecture} />;
}

function LectureCompanionWorkspace({
  course,
  lecture,
}: {
  course: Course;
  lecture: LectureSession;
}) {
  const { courseColors } = useThemeStore();
  const { openAIWithContext } = useUIStore();

  const [view, setView] = useState<CompanionView>(
    lecture.phase === "ended" && lecture.defaultTranscriptState === "available"
      ? "transcript"
      : "notes"
  );
  const [phase, setPhase] = useState<LectureSessionPhase>(lecture.phase);
  const [transcriptState, setTranscriptState] = useState<TranscriptAvailability>(
    lecture.defaultTranscriptState
  );
  const [notes, setNotes] = useState<string>(FIXTURE_NOTES_DEFAULT);
  const [bookmarks, setBookmarks] = useState<LectureBookmark[]>(
    FIXTURE_DEFAULT_BOOKMARKS
  );
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [savedAt, setSavedAt] = useState<Date>(() => defaultFixtureSavedTime());
  const [toast, setToast] = useState<string | null>(null);
  const [simVisibleCount, setSimVisibleCount] = useState<number>(2);
  const [simRunning, setSimRunning] = useState<boolean>(false);

  const caretRef = useRef<number | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const savingFinishTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const simIntervalRef = useRef<number | null>(null);
  const notesRef = useRef(notes);
  const bookmarksRef = useRef(bookmarks);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    bookmarksRef.current = bookmarks;
  }, [bookmarks]);

  // Hydrate browser-only synthetic prototype draft after mount to keep SSR deterministic.
  useEffect(() => {
    const hydrateTimer = window.setTimeout(() => {
      const saved = loadFixtureLectureDraft(lecture.id);
      if (!saved) return;
      setNotes(saved.notes);
      setBookmarks(saved.bookmarks);
      const parsedDate = new Date(saved.savedAtIso);
      if (Number.isFinite(parsedDate.getTime())) {
        setSavedAt(parsedDate);
      }
      setSaveState("saved");
    }, 0);
    return () => window.clearTimeout(hydrateTimer);
  }, [lecture.id]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
      if (savingFinishTimerRef.current) window.clearTimeout(savingFinishTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(message);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const commitSave = useCallback(
    (explicitFeedback = false) => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
      if (savingFinishTimerRef.current) window.clearTimeout(savingFinishTimerRef.current);
      setSaveState("saving");
      savingFinishTimerRef.current = window.setTimeout(() => {
        const now = new Date();
        saveFixtureLectureDraft(lecture.id, {
          notes: notesRef.current,
          bookmarks: bookmarksRef.current,
          savedAtIso: now.toISOString(),
        });
        setSavedAt(now);
        setSaveState("saved");
        if (explicitFeedback) {
          showToast("Notes saved locally in browser prototype storage");
        }
      }, 350);
    },
    [lecture.id, showToast]
  );

  const handleNotesChange = useCallback(
    (nextNotes: string) => {
      setNotes(nextNotes);
      setSaveState("dirty");
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = window.setTimeout(() => {
        commitSave(false);
      }, 1500);
    },
    [commitSave]
  );

  const handleSaveNow = useCallback(() => {
    if (saveState !== "dirty") return;
    commitSave(true);
  }, [commitSave, saveState]);

  const handleToggleBullet = () => {
    const result = toggleBulletAtLine(notes, caretRef.current);
    if (!result) {
      showToast("Click a line in your notes first");
      return;
    }
    caretRef.current = result.caret;
    handleNotesChange(result.next);
  };

  const handleInsertTimestamp = () => {
    const result = insertTimestampAtCaret(
      notes,
      caretRef.current,
      formatClockTime(new Date())
    );
    caretRef.current = result.caret;
    handleNotesChange(result.next);
  };

  const handleToggleBookmark = useCallback(
    (candidate: LectureBookmark) => {
      setBookmarks((prev) => {
        const { next, added } = toggleBookmarkItem(prev, candidate);
        saveFixtureLectureDraft(lecture.id, {
          notes: notesRef.current,
          bookmarks: next,
          savedAtIso: savedAt.toISOString(),
        });
        showToast(added ? "Bookmarked — added to Key points" : "Bookmark removed");
        return next;
      });
    },
    [lecture.id, savedAt, showToast]
  );

  const handleBookmarkCurrentLine = () => {
    const line = getLineAtCaret(notes, caretRef.current);
    if (!line) {
      showToast("Click a line in your notes first");
      return;
    }
    const cleanText = line.text.replace(/^•\s*/, "").trim();
    if (!cleanText) {
      showToast("That line is empty");
      return;
    }
    const existing = bookmarks.find(
      (b) => b.source === "NOTES" && b.text === cleanText
    );
    handleToggleBookmark(
      existing ?? {
        id: `n-${Date.now()}`,
        source: "NOTES",
        sourceLabel: "NOTES",
        text: cleanText,
      }
    );
  };

  const handleRemoveBookmark = (id: string) => {
    const target = bookmarks.find((b) => b.id === id);
    if (target) handleToggleBookmark(target);
  };

  useEffect(() => {
    if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
    if (phase === "ended" && transcriptState === "simulated" && simRunning) {
      simIntervalRef.current = window.setInterval(() => {
        setSimVisibleCount((prev) => {
          if (prev >= FIXTURE_SIMULATED_SEGMENTS.length) {
            setSimRunning(false);
            return prev;
          }
          return prev + 1;
        });
      }, 3000);
    }
    return () => {
      if (simIntervalRef.current) window.clearInterval(simIntervalRef.current);
    };
  }, [phase, transcriptState, simRunning]);

  const handlePhaseChange = (nextPhase: LectureSessionPhase) => {
    setPhase(nextPhase);
    if (nextPhase === "ended" && transcriptState === "simulated") {
      setSimVisibleCount(2);
      setSimRunning(true);
    } else {
      setSimRunning(false);
    }
  };

  const handleTranscriptStateChange = (nextState: TranscriptAvailability) => {
    setTranscriptState(nextState);
    if (nextState === "simulated") {
      setSimVisibleCount(2);
      setSimRunning(true);
    } else {
      setSimRunning(false);
    }
  };

  const handleCopyPassage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Passage copied");
    } catch {
      showToast("Copy was blocked by the browser");
    }
  };

  const currentColor = courseColors[course.id] || "campus-blue";
  const pastel = getPastelScheme(currentColor);
  const meta = deriveCompanionMetadata(phase, transcriptState, course.code);
  const saveLabel =
    saveState === "saving"
      ? "Saving…"
      : saveState === "dirty"
      ? "Unsaved changes"
      : `Saved ${formatClockTime(savedAt)}`;
  const notesShortStatus =
    saveState === "dirty" ? "Unsaved changes" : `Saved ${formatClockTime(savedAt)}`;

  const openContextualAI = () => {
    openAIWithContext({
      title: `${lecture.title} · ${course.code} lecture`,
      courseId: course.id,
      courseCode: course.code,
      url: `/courses/${course.id}/lectures/${lecture.id}`,
      sourceNote: meta.aiEligibilityNote,
    });
  };

  const viewTabs: Array<{ id: CompanionView; label: string }> = [
    { id: "notes", label: "Notes" },
    { id: "transcript", label: "Transcript" },
    { id: "summary", label: "Summary" },
  ];

  const handleViewTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (idx + 1) % viewTabs.length;
    else if (event.key === "ArrowLeft")
      nextIdx = (idx - 1 + viewTabs.length) % viewTabs.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = viewTabs.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    setView(viewTabs[nextIdx].id);
    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
      '[role="tab"]'
    );
    tabs?.[nextIdx]?.focus();
  };

  return (
    <PageContainer className="py-4 md:py-6">
      <div className="mx-auto w-full max-w-6xl xl:max-w-[1280px] space-y-4 sm:space-y-5">
        {toast && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-info-border bg-info-bg px-3.5 py-2.5 text-xs font-semibold text-info shadow-2xs animate-in fade-in duration-200"
          >
            <SoftCheckIcon className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Prototype States Bar (design preview switcher, clearly labeled) */}
        <div
          aria-label="Prototype controls, not live Google Meet data"
          className="flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-xl border border-dashed border-divider-dash bg-surface/60 px-3 py-2 text-[11px] text-textSecondary"
        >
          <span className="text-[10px] font-bold tracking-[0.06em] text-textPrimary uppercase">
            PROTOTYPE STATES
          </span>

          <label className="flex items-center gap-1.5">
            <span className="hidden sm:inline">Session</span>
            <select
              aria-label="Session phase"
              value={phase}
              onChange={(e) =>
                handlePhaseChange(e.target.value as LectureSessionPhase)
              }
              className="rounded-lg border border-border bg-surface px-2 py-1 text-[11px] text-textPrimary cursor-pointer"
            >
              <option value="scheduled">Before lecture · scheduled</option>
              <option value="ended">After lecture · ended</option>
            </select>
          </label>

          {phase === "ended" && (
            <label className="flex items-center gap-1.5">
              <span className="hidden sm:inline">Transcript</span>
              <select
                aria-label="Transcript state"
                value={transcriptState}
                onChange={(e) =>
                  handleTranscriptStateChange(
                    e.target.value as TranscriptAvailability
                  )
                }
                className="rounded-lg border border-border bg-surface px-2 py-1 text-[11px] text-textPrimary cursor-pointer"
              >
                <option value="available">Official transcript available</option>
                <option value="unavailable">Transcript unavailable</option>
                <option value="permission_required">Permission required</option>
                <option value="processing">Processing</option>
                <option value="simulated">Simulated live transcript</option>
              </select>
            </label>
          )}

          {phase === "ended" && transcriptState === "simulated" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span>Demo publisher:</span>
              <button
                type="button"
                onClick={() => {
                  if (simRunning) setSimRunning(false);
                  else if (simVisibleCount < FIXTURE_SIMULATED_SEGMENTS.length)
                    setSimRunning(true);
                }}
                className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-bold text-textPrimary hover:bg-canvas cursor-pointer"
              >
                {simRunning
                  ? "Pause"
                  : simVisibleCount >= FIXTURE_SIMULATED_SEGMENTS.length
                  ? "Finished"
                  : "Start"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimVisibleCount(2);
                  setSimRunning(true);
                }}
                className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-bold text-textPrimary hover:bg-canvas cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}

          <span className="hidden text-textTertiary sm:ml-auto lg:inline">
            Fixture lecture · design preview states
          </span>
        </div>

        {/* Focused Lecture Header */}
        <LectureHeader
          courseId={course.id}
          courseCode={course.code}
          lecture={lecture}
          phase={phase}
          pastel={pastel}
          onOpenAI={openContextualAI}
          onFixtureJoin={() =>
            showToast(
              "Fixture link — no live Google Meet meeting is joined in this preview."
            )
          }
        />

        {/* Workspace 2-Col Grid */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-3.5">
            {/* View Switcher + Save Status */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Lecture companion views"
                className="flex w-full items-center rounded-full border border-border/60 bg-segment p-1 text-xs sm:inline-flex sm:w-auto"
              >
                {viewTabs.map((tab, idx) => {
                  const selected = view === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setView(tab.id)}
                      onKeyDown={(e) => handleViewTabKeyDown(e, idx)}
                      className={cn(
                        "flex flex-1 min-h-[36px] sm:min-h-0 sm:flex-initial items-center justify-center rounded-full px-3.5 py-1.5 font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                        selected
                          ? "bg-segment-on font-bold text-textPrimary shadow-sm"
                          : "text-textSecondary hover:text-textPrimary"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <span
                role="status"
                className={cn(
                  "hidden items-center gap-1.5 text-[11px] font-semibold sm:inline-flex",
                  saveState === "dirty"
                    ? "text-warning"
                    : saveState === "saved"
                    ? "text-success"
                    : "text-textTertiary"
                )}
              >
                {saveState === "saving" && (
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-border border-t-primary" />
                )}
                <span>{saveLabel}</span>
              </span>
            </div>

            {view === "notes" && (
              <LectureNotesEditor
                notes={notes}
                saveState={saveState}
                saveLabel={saveLabel}
                onNotesChange={handleNotesChange}
                onCaretChange={(c) => {
                  caretRef.current = c;
                }}
                onToggleBullet={handleToggleBullet}
                onInsertTimestamp={handleInsertTimestamp}
                onBookmarkLine={handleBookmarkCurrentLine}
                onSaveNow={handleSaveNow}
              />
            )}

            {view === "transcript" && (
              <LectureTranscript
                phase={phase}
                transcriptState={transcriptState}
                bookmarks={bookmarks}
                simVisibleCount={simVisibleCount}
                simRunning={simRunning}
                onToggleBookmark={handleToggleBookmark}
                onCopyPassage={handleCopyPassage}
                onBackToNotes={() => setView("notes")}
              />
            )}

            {view === "summary" && (
              <LectureSummary meta={meta} onAskSummary={openContextualAI} />
            )}

            {phase === "ended" && transcriptState === "simulated" && (
              <div className="flex items-start gap-2 rounded-xl border border-border bg-canvas p-3 text-[11px] text-textSecondary">
                <SoftAlertCircleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-textTertiary" />
                <span>
                  Simulated transcript segments are prewritten fixtures running locally in this browser — not Supabase Realtime broadcasts or live Google Meet captions.
                </span>
              </div>
            )}
          </div>

          <LectureSideRail
            courseCode={course.code}
            courseName={course.name}
            lecture={lecture}
            meta={meta}
            notesShortStatus={notesShortStatus}
            bookmarks={bookmarks}
            onRemoveBookmark={handleRemoveBookmark}
            onOpenAI={openContextualAI}
            onOpenSummary={() => setView("summary")}
          />
        </div>
      </div>
    </PageContainer>
  );
}
