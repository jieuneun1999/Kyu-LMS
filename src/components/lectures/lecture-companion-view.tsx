"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layouts/page-container";
import { getLineAtCaret, insertTimestampAtCaret, toggleBulletAtLine } from "@/features/lectures/companion-logic";
import { elapsedTime, type LectureDetail, type LectureNote } from "@/features/lectures/domain";
import { presentLecture } from "@/features/lectures/presentation";
import type { CompanionView, SaveState } from "@/features/lectures/types";
import type { Course } from "@/features/courses/types";
import { workspaceApi } from "@/features/personal-tasks/client";
import { getPastelScheme } from "@/lib/course-pastels";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { useUIStore } from "@/stores/ui-store";
import { LectureCapture } from "./lecture-capture";
import { LectureHeader } from "./lecture-header";
import { LectureNotesEditor } from "./lecture-notes-editor";
import { LectureSideRail } from "./lecture-side-rail";
import { LectureSummary } from "./lecture-summary";
import { LectureTranscript } from "./lecture-transcript";
import { useLectureFeed } from "./use-lecture-feed";

const clock = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit", hour12: true });
const tabs: { id: CompanionView; label: string }[] = [
  { id: "notes", label: "Notes" }, { id: "transcript", label: "Transcript" }, { id: "summary", label: "Summary" },
];

export function LectureCompanionView({ courseId, lectureId }: { courseId: string; lectureId: string }) {
  const course = useAcademicStore(state => state.courses.find(entry => entry.id === courseId));
  const owner = useAcademicStore(state => state.ownerId);
  const ready = useAcademicStore(state => state.taskStatus === "ready");
  if (course && owner) return <LecturePanel key={owner + courseId + lectureId} course={course} owner={owner} lectureId={lectureId} />;
  return <PageContainer className="space-y-3 py-16 text-center">
    <p role="status">{ready ? "This course is unavailable in your workspace." : "Loading course workspace…"}</p>
    <Link href="/courses" className="text-xs font-semibold text-link">Return to Courses</Link>
  </PageContainer>;
}

function LecturePanel({ course, owner, lectureId }: { course: Course; owner: string; lectureId: string }) {
  const { detail, error, connected, refresh, path } = useLectureFeed(owner, course.id, lectureId);
  if (!detail) return <PageContainer className="space-y-3 py-16 text-center">
    <p role="status">{error || "Loading lecture…"}</p>
    <Link href={"/courses/" + course.id + "?tab=lectures"} className="text-xs font-semibold text-link">Return to Lectures</Link>
  </PageContainer>;
  return <LectureWorkspace course={course} owner={owner} path={path} detail={detail} error={error} connected={connected} refresh={refresh} />;
}

function LectureWorkspace({ course, owner, path, detail, error, connected, refresh }: {
  course: Course; owner: string; path: string; detail: LectureDetail; error: string; connected: boolean; refresh: () => Promise<void>;
}) {
  const { lecture, canStudy, canManage } = detail;
  const card = presentLecture(lecture, course.id);
  const color = useThemeStore(state => state.courseColors[course.id]);
  const openAI = useUIStore(state => state.openAIWithContext);
  const [view, setView] = useState<CompanionView>(() => typeof window !== "undefined" && window.location.hash.startsWith("#segment-") ? "transcript" : "notes");
  const [notes, setNotes] = useState(detail.note?.body ?? "");
  const [saved, setSaved] = useState<LectureNote | null>(detail.note);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [message, setMessage] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const draft = useRef(notes);
  const persisted = useRef(notes);
  const caret = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saving = useRef(false);
  const write = useCallback((payload: object, timeout?: number) => workspaceApi(owner, path, "POST", payload, timeout), [owner, path]);

  const save = useCallback(async function saveDraft() {
    clearTimeout(timer.current);
    if (saving.current || draft.current === persisted.current) return;
    saving.current = true;
    const body = draft.current;
    setSaveState("saving");
    try {
      const result = await write({ action: "notes", body }) as LectureNote;
      persisted.current = result.body;
      setSaved(result);
      setSaveState(draft.current === result.body ? "saved" : "dirty");
      if (draft.current !== result.body) timer.current = setTimeout(() => void saveDraft(), 1500);
    } catch (failure) {
      setSaveState("error");
      setMessage(failure instanceof Error ? failure.message : "Notes could not be saved.");
    } finally { saving.current = false; }
  }, [write]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function updateNotes(next: string) {
    if (next.length > 12000) { setMessage("Keep notes within 12,000 characters."); return; }
    draft.current = next;
    setNotes(next);
    setSaveState(next === persisted.current ? "saved" : "dirty");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 1500);
  }

  async function mutate(payload: object) {
    if (actionBusy) return;
    setActionBusy(true);
    setMessage("");
    try { await write(payload); await refresh(); }
    catch (failure) { setMessage(failure instanceof Error ? failure.message : "The change could not be saved."); }
    finally { setActionBusy(false); }
  }
  function toggleBookmark(target: { sequence: number } | { text: string }) {
    const old = detail.bookmarks.find(entry => "sequence" in target ? entry.segment_sequence === target.sequence : entry.note_text === target.text);
    void mutate(old ? { action: "unbookmark", id: old.id } : { action: "bookmark", id: crypto.randomUUID(), ...target });
  }

  const live = detail.captureLive;
  const segments = new Map(detail.segments.map(part => [part.sequence, part]));
  const bookmarks = detail.bookmarks.flatMap(entry => {
    const segment = entry.segment_sequence === null ? undefined : segments.get(entry.segment_sequence);
    if (segment) return [{ id: entry.id, text: segment.content, sourceLabel: "TRANSCRIPT · " + elapsedTime(segment.offset_ms) }];
    return entry.note_text ? [{ id: entry.id, text: entry.note_text, sourceLabel: "NOTES" }] : [];
  });

  function viewSegment(sequence: number) {
    setView("transcript");
    window.history.replaceState(null, "", "#segment-" + sequence);
    window.requestAnimationFrame(() => document.getElementById("segment-" + sequence)?.scrollIntoView({ block: "center" }));
  }
  useEffect(() => {
    const followLink = () => {
      if (!window.location.hash.startsWith("#segment-")) return;
      setView("transcript");
      window.requestAnimationFrame(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "center" }));
    };
    followLink();
    window.addEventListener("hashchange", followLink);
    return () => window.removeEventListener("hashchange", followLink);
  }, [detail.segments.length]);

  const saveLabel = saveState === "saving" ? "Saving…" : saveState === "error" ? "Couldn’t save · Retry"
    : saveState === "dirty" ? "Unsaved changes" : saved ? "Saved " + clock.format(new Date(saved.updated_at)) : "Private notes";
  const meta = {
    transcriptLabel: live ? "In progress" : detail.segments.length ? "Available" : "Unavailable",
    eligibilityAllowed: canStudy,
    eligibilityLabel: canStudy ? "Approved for study" : "Unavailable to AI",
    sideStatusLabel: canStudy ? "Ready" : "Course materials",
    sideStatusTone: canStudy ? "success" as const : "neutral" as const,
    sideStatusText: canStudy ? "Kyu can answer from approved transcript excerpts." : "Ask Kyu about indexed materials for this course.",
  };
  function ask() {
    openAI({
      title: canStudy ? lecture.title : course.name, courseId: course.id, courseCode: course.code,
      lectureId: canStudy ? lecture.id : undefined,
      url: canStudy ? "/courses/" + course.id + "/lectures/" + lecture.id : "/courses/" + course.id,
      sourceNote: canStudy ? "Uses the approved lecture transcript." : "Uses indexed course materials.",
    });
  }

  function keyTab(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = event.key === "ArrowRight" ? (index + 1) % tabs.length :
      event.key === "ArrowLeft" ? (index + tabs.length - 1) % tabs.length :
      event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : null;
    if (target === null) return;
    event.preventDefault();
    setView(tabs[target].id);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[target]?.focus();
  }

  return (
    <PageContainer className="py-4 md:py-6">
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5 xl:max-w-[1280px]">
        {(message || error) && <p role="status" className="rounded-xl border border-border bg-surface p-3 text-xs text-textPrimary">{message || error}</p>}
        <LectureHeader courseId={course.id} courseCode={course.code} lecture={card} phase={card.phase} pastel={getPastelScheme(color ?? "campus-blue")} onOpenAI={ask} />
        {canManage && lecture.status === "published" && <LectureCapture owner={owner} path={path} detail={detail} refresh={refresh} />}
        {canManage && lecture.capture_ended_at && detail.segments.length > 0 && !lecture.ai_shared && (
          <label className="flex items-center gap-2 text-xs text-textSecondary">
            <input type="checkbox" disabled={actionBusy} onChange={event => { if (event.target.checked) void mutate({ action: "share" }); }} />
            Allow Kyu AI to process approved transcript excerpts for this course.
          </label>
        )}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-3.5">
            <div role="tablist" aria-label="Lecture companion views" className="flex w-full items-center self-start rounded-full border border-border/60 bg-segment p-1 text-xs sm:w-auto">
              {tabs.map((tab, index) => <button key={tab.id} type="button" role="tab" aria-selected={view === tab.id}
                tabIndex={view === tab.id ? 0 : -1} onKeyDown={event => keyTab(event, index)} onClick={() => setView(tab.id)}
                className={cn("flex min-h-[36px] flex-1 items-center justify-center rounded-full px-3.5 py-1.5 font-semibold sm:min-h-0 sm:flex-initial",
                  view === tab.id ? "bg-segment-on font-bold text-textPrimary shadow-sm" : "text-textSecondary hover:text-textPrimary")}>{tab.label}</button>)}
            </div>
            {view === "notes" && <LectureNotesEditor notes={notes} saveLabel={saveLabel} saveState={saveState} onNotesChange={updateNotes}
              onCaretChange={position => { caret.current = position; }} onSaveNow={() => void save()}
              onToggleBullet={() => {
                const next = toggleBulletAtLine(notes, caret.current);
                if (next) { caret.current = next.caret; updateNotes(next.next); }
              }}
              onInsertTimestamp={() => {
                const next = insertTimestampAtCaret(notes, caret.current, clock.format(new Date()));
                caret.current = next.caret;
                updateNotes(next.next);
              }}
              onBookmarkLine={() => {
                const line = getLineAtCaret(notes, caret.current)?.text.replace(/^•\s*/, "").trim();
                if (line) toggleBookmark({ text: line });
              }} />}
            {view === "transcript" && (lecture.incomplete || (lecture.capture_started_at && !live && !lecture.capture_ended_at)) && (
              <p role="status" className="rounded-xl border border-border bg-surface p-3 text-xs text-warning">
                Some speech may be missing. Kyu shows only the clips saved before capture stopped.
              </p>
            )}
            {view === "transcript" && <LectureTranscript segments={detail.segments} live={live} connected={connected} source={lecture.capture_source}
              bookmarked={new Set(detail.bookmarks.flatMap(entry => entry.segment_sequence === null ? [] : [entry.segment_sequence]))}
              onBookmark={sequence => toggleBookmark({ sequence })}
              onCopy={text => void navigator.clipboard.writeText(text).then(() => setMessage("Passage copied."), () => setMessage("The browser blocked copying."))} />}
            {view === "summary" && <LectureSummary detail={detail} onSegment={viewSegment}
              onGenerate={async () => { await write({ action: "summary" }, 40000); await refresh(); }} />}
          </div>
          <LectureSideRail courseCode={course.code} courseName={course.name} lecture={card} meta={meta}
            notesShortStatus={saveLabel} bookmarks={bookmarks} onRemoveBookmark={id => void mutate({ action: "unbookmark", id })}
            onOpenAI={ask} onOpenSummary={() => setView("summary")} />
        </div>
      </div>
    </PageContainer>
  );
}
