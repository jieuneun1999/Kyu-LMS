"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SoftAlertTriangleIcon } from "@/components/atoms";
import { PageContainer } from "@/components/layouts/page-container";
import { getLineAtCaret, insertTimestampAtCaret, toggleBulletAtLine } from "@/features/lectures/companion-logic";
import { elapsedTime, type LectureDetail, type LectureNote } from "@/features/lectures/domain";
import { presentLecture } from "@/features/lectures/presentation";
import type { CompanionView, SaveState } from "@/features/lectures/types";
import type { Course } from "@/features/courses/types";
import { workspaceApi } from "@/features/personal-tasks/client";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { useUIStore } from "@/stores/ui-store";
import { LectureCapture, type CaptureActivity } from "./lecture-capture";
import { LectureHeader } from "./lecture-header";
import { LectureNotesEditor } from "./lecture-notes-editor";
import { LectureRecordings, recordingWarning } from "./lecture-recordings";
import { LectureSideRail } from "./lecture-side-rail";
import { LectureSummary, LectureSummaryStatus, useLectureSummary } from "./lecture-summary";
import { LectureTranscript } from "./lecture-transcript";
import { useLectureFeed } from "./use-lecture-feed";

const clock = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit", hour12: true });
const recordingDay = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric" });
const tabs: { id: CompanionView; label: string }[] = [
  { id: "notes", label: "Notes" }, { id: "transcript", label: "Transcript" }, { id: "summary", label: "Summary" },
];

export function LectureCompanionView({
  courseId,
  lectureId,
  courseBaseHref = "/courses",
}: {
  courseId: string;
  lectureId: string;
  courseBaseHref?: string;
}) {
  const course = useAcademicStore(state => state.courses.find(entry => entry.id === courseId));
  const owner = useAcademicStore(state => state.ownerId);
  // A background refresh is still ready, so only the first load may say it is loading.
  const ready = useAcademicStore(state => state.taskStatus !== "idle" && state.taskStatus !== "loading");
  if (course && owner) return <LecturePanel key={owner + courseId + lectureId} course={course} owner={owner} lectureId={lectureId} courseBaseHref={courseBaseHref} />;
  return <PageContainer className="space-y-3 py-16 text-center">
    <p role="status">{ready ? "This course is unavailable in your workspace." : "Loading course workspace…"}</p>
    <Link href={courseBaseHref} className="text-xs font-semibold text-link">
      {courseBaseHref === "/teacher/classes" ? "Return to My Classes" : "Return to Courses"}
    </Link>
  </PageContainer>;
}

function LecturePanel({ course, owner, lectureId, courseBaseHref }: { course: Course; owner: string; lectureId: string; courseBaseHref: string }) {
  const { detail, error, connected, refresh, select, follow, path } = useLectureFeed(owner, course.id, lectureId);
  if (!detail && error) return <PageContainer className="space-y-3 py-16 text-center">
    <p role="alert">{error}</p>
    <Link href={`${courseBaseHref}/${course.id}?tab=lectures`} className="text-xs font-semibold text-link">Return to Lectures</Link>
  </PageContainer>;
  if (!detail) return <PageContainer className="py-4 md:py-6">
    <div role="status" aria-label="Loading lecture" className="mx-auto w-full max-w-6xl space-y-4 xl:max-w-[1280px]">
      <span className="sr-only">Loading lecture…</span>
      <div aria-hidden="true" className="kyu-skeleton h-40 rounded-2xl" />
      <div aria-hidden="true" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3.5"><div className="kyu-skeleton h-16 rounded-2xl" /><div className="kyu-skeleton h-10 w-64 rounded-full" /><div className="kyu-skeleton h-72 rounded-2xl" /></div>
        <div className="kyu-skeleton hidden h-80 rounded-2xl lg:block" />
      </div>
    </div>
  </PageContainer>;
  return <LectureWorkspace course={course} owner={owner} path={path} detail={detail} error={error} connected={connected}
    refresh={refresh} select={select} follow={follow} courseBaseHref={courseBaseHref} />;
}

const idle: CaptureActivity = { phase: "idle", transcribing: false, recording: null };

function LectureWorkspace({ course, owner, path, detail, error, connected, refresh, select, follow, courseBaseHref }: {
  course: Course; owner: string; path: string; detail: LectureDetail; error: string; connected: boolean; refresh: () => Promise<void>;
  select: (recording: string | null) => Promise<void>; follow: (segment: number) => Promise<void>; courseBaseHref: string;
}) {
  const { lecture, canStudy, canManage } = detail;
  const card = presentLecture(lecture, course.id);
  const courseColors = useThemeStore(state => state.courseColors);
  const customCourseColors = useThemeStore(state => state.customCourseColors);
  const workspaceTheme = useThemeStore(state => state.workspaceTheme);
  const workspaceFrame = useThemeStore(state => state.workspaceFrame);
  const isDark = useResolvedDarkMode();
  const visuals = resolveCourseVisuals({
    course,
    courseColors,
    customCourseColors,
    workspaceTheme,
    workspaceFrame,
    isDark,
  });
  const openAI = useUIStore(state => state.openAIWithContext);
  const assistantEnabled = useUIStore(state => state.assistantEnabled);
  // Past lectures open on what exists: the transcript, unless the viewer has notes or is about to record.
  const [view, setView] = useState<CompanionView>(() => (typeof window !== "undefined" && window.location.hash.startsWith("#segment-"))
    || (detail.segments.length > 0 && !detail.note?.body && !canManage) ? "transcript" : "notes");
  const [toast, setToast] = useState("");
  const [notes, setNotes] = useState(detail.note?.body ?? "");
  const [saved, setSaved] = useState<LectureNote | null>(detail.note);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [message, setMessage] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [activity, setActivity] = useState<CaptureActivity>(idle);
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

  const recording = detail.recording;
  const summaryState = useLectureSummary(detail, async action => {
    await write({ action, recording: recording?.id }, action === "summary" ? 45000 : 15000);
    await refresh();
  });
  function openSummary() {
    setView("summary");
    window.requestAnimationFrame(() => document.getElementById("lecture-summary")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  const localCapture = activity.recording !== null && activity.recording === recording?.id;
  const live = detail.captureLive || (localCapture && activity.phase !== "finishing");
  const warning = recordingWarning(recording);
  const bookmarks = detail.bookmarks.flatMap(entry => {
    const segment = entry.segment;
    if (segment) {
      const other = segment.recording_id !== recording?.id ? detail.recordings.find(row => row.id === segment.recording_id) : undefined;
      const when = other ? " · " + recordingDay.format(new Date(other.started_at)) : "";
      return [{ id: entry.id, text: segment.content, sourceLabel: "TRANSCRIPT · " + elapsedTime(segment.offset_ms) + when }];
    }
    return entry.note_text ? [{ id: entry.id, text: entry.note_text, sourceLabel: "NOTES" }] : [];
  });

  function viewSegment(sequence: number) {
    setView("transcript");
    window.history.replaceState(null, "", "#segment-" + sequence);
    window.requestAnimationFrame(() => document.getElementById("segment-" + sequence)?.scrollIntoView({ block: "center" }));
  }
  const shown = useRef(detail.segments);
  shown.current = detail.segments;
  useEffect(() => {
    const followLink = () => {
      if (!window.location.hash.startsWith("#segment-")) return;
      const sequence = Number(window.location.hash.slice(9));
      if (Number.isInteger(sequence) && sequence > 0 && !shown.current.some(part => part.sequence === sequence)) void follow(sequence);
      setView("transcript");
      window.requestAnimationFrame(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "center" }));
    };
    followLink();
    window.addEventListener("hashchange", followLink);
    return () => window.removeEventListener("hashchange", followLink);
  }, [detail.recording?.id, detail.segments.length, follow]);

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
      lectureId: canStudy ? lecture.id : undefined, recordingId: canStudy ? recording?.id : undefined,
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

  const inTeacherWorkspace = courseBaseHref === "/teacher/classes";
  return (
    <PageContainer className="py-4 md:py-6">
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5 xl:max-w-[1280px]">
        {(message || error) && <p role="status" className="rounded-xl border border-border bg-surface p-3 text-xs text-textPrimary">{message || error}</p>}
        <LectureHeader courseId={course.id} courseCode={course.code} lecture={card} phase={card.phase} pastel={visuals} onOpenAI={inTeacherWorkspace || !assistantEnabled ? undefined : ask} isInstructor={canManage} courseBaseHref={courseBaseHref} />
        {canManage && lecture.status === "published" && <LectureCapture owner={owner} path={path} detail={detail} refresh={refresh}
          onSelect={select} onActivity={setActivity}
          history={recording ? <LectureRecordings embedded recordings={detail.recordings} selected={recording} onSelect={id => void select(id)} /> : undefined}
          footer={<>
            <LectureSummaryStatus detail={detail} state={summaryState} onOpen={openSummary} />
            {(lecture.ai_shared || detail.recordings.some(row => (row.status === "completed" || row.status === "incomplete") && row.segment_count > 0)) && (
            <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-xs text-textSecondary">
              <input type="checkbox" className="h-4.5 w-4.5 shrink-0 cursor-pointer accent-primary" disabled={actionBusy} checked={lecture.ai_shared}
                onChange={event => void mutate({ action: event.target.checked ? "share" : "unshare" })} />
              Let students ask Kyu AI about these transcripts
            </label>)}
          </>} />}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-3.5">
            {!canManage && <LectureRecordings recordings={detail.recordings} selected={recording} onSelect={id => void select(id)} />}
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
            {view !== "notes" && warning && (
              <p role="status" className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-bg p-3 text-xs text-warning">
                <SoftAlertTriangleIcon className="mt-px h-3.5 w-3.5 shrink-0" />{warning}
              </p>
            )}
            {view === "transcript" && <LectureTranscript recordingKey={recording?.id ?? null} segments={detail.segments} live={live}
              transcribing={localCapture && activity.transcribing} connected={connected} source={recording?.capture_source ?? null}
              bookmarked={new Set(detail.bookmarks.flatMap(entry => entry.segment_sequence === null ? [] : [entry.segment_sequence]))}
              onBookmark={sequence => toggleBookmark({ sequence })}
              onCopy={text => void navigator.clipboard.writeText(text).then(() => setToast("Passage copied"), () => setToast("The browser blocked copying"))} />}
            {view === "summary" && <LectureSummary detail={detail} state={summaryState} onSegment={viewSegment} />}
          </div>
          {toast && <ToastNote key={toast} text={toast} onDone={setToast} />}
          <LectureSideRail courseCode={course.code} courseName={course.name} lecture={card} meta={meta}
            notesShortStatus={saveLabel} bookmarks={bookmarks} onRemoveBookmark={id => void mutate({ action: "unbookmark", id })}
            onOpenAI={inTeacherWorkspace || !assistantEnabled ? undefined : ask} onOpenSummary={canManage ? undefined : openSummary} summaryPublished={Boolean(detail.summary?.published)} />
        </div>
      </div>
    </PageContainer>
  );
}

function ToastNote({ text, onDone }: { text: string; onDone: (value: string) => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDone(""), 2400);
    return () => window.clearTimeout(timer);
  }, [onDone]);
  return <p role="status" className="animate-in fade-in slide-in-from-bottom-2 fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 rounded-full bg-textPrimary px-4 py-2 text-xs font-semibold text-canvas shadow-lg md:bottom-8">{text}</p>;
}
