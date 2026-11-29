"use client";

import { useEffect, useRef, useState } from "react";
import { lectureFormValues, presentLecture } from "@/features/lectures/presentation";
import type { Lecture, LectureListData, LectureListItem } from "@/features/lectures/domain";
import { workspaceApi } from "@/features/personal-tasks/client";
import { LectureRow } from "./lecture-row";
import { KyuMascot } from "@/components/mascot/kyu-mascot";

const field = "w-full min-h-[40px] rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-textPrimary";
const action = "rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text disabled:opacity-50";
const choice = "flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition-colors";
const DRAFT_KEY = "kyu:lecture-draft:";

type LinkMode = "create" | "link";
type Pending = "idle" | "authorizing" | "creating" | "publishing";
/** The request id travels with the draft, so a retry after consent resumes the same receipt instead of creating a second meeting. */
type SavedDraft = { title: string; date: string; start: string; end: string; mode: LinkMode; requestId: string; attempt: string };

const RETURN_MESSAGES: Record<string, string> = {
  published: "Lecture published with a new Google Meet link.",
  cancelled: "Google Meet access wasn’t granted, so nothing was published. Publish again, or use an existing link.",
  not_granted: "Kyu needs permission to create Google Meet links. Publish again and allow it, or use an existing link.",
  wrong_account: "Use the Google account already connected to Kyu, or use an existing link.",
  uncertain: "Google may have created a meeting, but Kyu didn’t get its link. Nothing was published. Use an existing link, or publish again.",
  failed: "Kyu couldn’t create the Google Meet link. Your draft is kept below. Publish again, or use an existing link.",
};

function readMeetReturn(courseId: string) {
  if (typeof window === "undefined") return null;
  const outcome = new URLSearchParams(window.location.search).get("meet");
  if (!outcome) return null;
  const message = RETURN_MESSAGES[outcome] ?? RETURN_MESSAGES.failed;
  let draft: SavedDraft | null = null;
  try {
    const saved = outcome === "published" ? null : sessionStorage.getItem(DRAFT_KEY + courseId);
    draft = saved ? JSON.parse(saved) as SavedDraft : null;
  } catch {
    draft = null;
  }
  return { message, draft, mode: (outcome === "uncertain" ? "link" : draft?.mode ?? "create") as LinkMode };
}

function clearMeetReturn(courseId: string) {
  const query = new URLSearchParams(window.location.search);
  query.delete("meet");
  const rest = query.toString();
  window.history.replaceState(null, "", window.location.pathname + (rest ? "?" + rest : ""));
  sessionStorage.removeItem(DRAFT_KEY + courseId);
}

export function LectureList({
  owner,
  courseId,
  courseCode,
  data,
  onChange,
  courseBaseHref = "/courses",
  addOpen,
  onAddOpenChange,
  hideAddButton = false,
}: {
  owner: string;
  courseId: string;
  courseCode: string;
  data: LectureListData;
  onChange: () => void;
  courseBaseHref?: string;
  addOpen?: boolean;
  onAddOpenChange?: (open: boolean) => void;
  hideAddButton?: boolean;
}) {
  // A return from Google's Meet consent arrives as ?meet=<outcome>. Unless it published, the saved draft comes back.
  const [returned] = useState(() => readMeetReturn(courseId));
  const [form, setForm] = useState<LectureListItem | "new" | null>(() => returned?.draft && addOpen === undefined ? "new" : null);
  const [confirm, setConfirm] = useState<Lecture | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Pending>("idle");
  const busy = pending !== "idle";
  const [notice, setNotice] = useState(returned?.message ?? "");
  const [linkMode, setLinkMode] = useState<LinkMode>(returned?.mode ?? "create");
  const [restored, setRestored] = useState<SavedDraft | null>(returned?.draft ?? null);
  // One id per opened form: a repeated click or a retry after a lost response publishes the same lecture once.
  const [requestId, setRequestId] = useState(() => returned?.draft?.requestId ?? crypto.randomUUID());
  const lastAttempt = useRef<string | null>(returned?.draft?.attempt ?? null);
  const path = "/api/lectures/" + courseId;
  const editing = form && form !== "new" ? form : undefined;
  const isAddingNew = addOpen !== undefined ? addOpen : form === "new";

  useEffect(() => {
    if (!returned) return;
    clearMeetReturn(courseId);
    if (returned.draft) onAddOpenChange?.(true);
  }, [returned, courseId, onAddOpenChange]);

  function finish() {
    setForm(null);
    onAddOpenChange?.(false);
    setConfirm(null);
    setRestored(null);
    setRequestId(crypto.randomUUID());
    lastAttempt.current = null;
    onChange();
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    // A recorded lecture keeps its schedule and link; only its title can change.
    if (editing?.recorded) return hold(path + "/" + editing.id, { title: fields.title, action: "rename" });
    if (editing) return hold(path + "/" + editing.id, { ...fields, action: "edit" });
    // Retrying the same draft and method reuses its request id; an edited draft or a switched method is a new request.
    const attempt = JSON.stringify([linkMode, fields.title, fields.date, fields.start, fields.end ?? "", fields.meetUrl ?? ""]);
    let id = requestId;
    if (lastAttempt.current && lastAttempt.current !== attempt) {
      id = crypto.randomUUID();
      setRequestId(id);
    }
    lastAttempt.current = attempt;
    if (linkMode === "link") return hold(path, { ...fields, requestId: id, meetMode: "link" });
    setPending("creating");
    setError("");
    setNotice("");
    try {
      const result = await workspaceApi(owner, path, "POST", { ...fields, requestId: id, meetMode: "create" }, 30000) as { status: string; authorizationUrl?: string };
      if (result.status === "consent" && result.authorizationUrl) {
        setPending("authorizing");
        const draft: SavedDraft = { title: fields.title, date: fields.date, start: fields.start, end: fields.end ?? "", mode: "create", requestId: id, attempt };
        sessionStorage.setItem(DRAFT_KEY + courseId, JSON.stringify(draft));
        window.location.assign(result.authorizationUrl);
        return;
      }
      setNotice(RETURN_MESSAGES.published);
      finish();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The lecture could not be published.");
    }
    setPending("idle");
  }
  async function hold(target: string, payload: object) {
    setPending("publishing");
    setError("");
    setNotice("");
    try {
      await workspaceApi(owner, target, "POST", payload);
      finish();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The lecture could not be saved.");
    } finally {
      setPending("idle");
    }
  }
  useEffect(() => {
    if (!form && !isAddingNew && !confirm) return;
    function close(event: KeyboardEvent) {
      if (event.key !== "Escape" || busy) return;
      setForm(null);
      onAddOpenChange?.(false);
      setConfirm(null);
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [form, isAddingNew, confirm, busy, onAddOpenChange]);

  const byId = new Map(data.lectures.map(lecture => [lecture.id, lecture]));
  const sessions = data.lectures.map(lecture => presentLecture(lecture, courseId));
  const upcoming = sessions.filter(lecture => lecture.phase === "scheduled").reverse();
  const previous = sessions.filter(lecture => lecture.phase !== "scheduled");

  function renderLectureForm(target?: LectureListItem) {
    const formValues = target ? lectureFormValues(target) : { ...lectureFormValues(), ...(restored ?? {}) };
    const creating = !target && linkMode === "create";
    return (
      <form
        key={target?.id ?? "new"}
        onSubmit={save}
        className={
          target
            ? "space-y-3 border-t border-border/60 bg-canvas/40 px-4 pb-4 pt-3.5"
            : "space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-2xs"
        }
      >
        <h3 className="text-sm font-bold text-textPrimary">
          {target ? "Edit lecture" : "Add lecture"}
        </h3>
        {target?.recorded && (
          <p className="text-xs leading-relaxed text-textSecondary">
            This lecture has a recording, so its date, times and Meet link stay as recorded. You can still change the title.
          </p>
        )}
        <label className="block space-y-1 text-xs text-textSecondary">
          Title
          <input
            name="title"
            required
            maxLength={160}
            defaultValue={formValues.title}
            className={field}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block min-w-0 space-y-1 text-xs text-textSecondary">
            Date (Manila)
            <input
              name="date"
              disabled={Boolean(target?.recorded)}
              type="date"
              required
              defaultValue={formValues.date}
              className={field}
            />
          </label>
          <label className="block min-w-0 space-y-1 text-xs text-textSecondary">
            Start time
            <input
              name="start"
              disabled={Boolean(target?.recorded)}
              type="time"
              required
              defaultValue={formValues.start}
              className={field}
            />
          </label>
          <label className="block min-w-0 space-y-1 text-xs text-textSecondary">
            End time (optional)
            <input
              name="end"
              disabled={Boolean(target?.recorded)}
              type="time"
              defaultValue={formValues.end}
              className={field}
            />
          </label>
        </div>
        {!target && (
          <fieldset className="space-y-1.5">
            <legend className="mb-1 text-xs text-textSecondary">Google Meet</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {([
                ["create", "Create Google Meet", "Generate a meeting link automatically."],
                ["link", "Use existing link", "Paste a Meet link you already have."],
              ] as const).map(([value, label, hint]) => (
                <label key={value} className={choice + (linkMode === value ? " border-primary bg-primary/5" : " border-border bg-canvas")}>
                  <input type="radio" name="linkMode" value={value} checked={linkMode === value} disabled={busy}
                    onChange={() => setLinkMode(value)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary" />
                  <span className="min-w-0">
                    <span className="block font-semibold text-textPrimary">{label}</span>
                    <span className="block text-textSecondary">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {!creating && (
          <label className="block space-y-1 text-xs text-textSecondary">
            Google Meet link
            <input
              name="meetUrl"
              disabled={Boolean(target?.recorded)}
              type="url"
              required
              defaultValue={formValues.meetUrl}
              className={field}
            />
          </label>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="submit" disabled={busy} className={action}>
            {pending === "authorizing" ? "Authorizing Google Meet…" : pending === "creating" ? "Creating meeting link…"
              : pending === "publishing" ? (target ? "Saving…" : "Publishing lecture…") : target ? "Save changes" : "Publish"}
          </button>
          <button
            type="button"
            disabled={busy}
            className="inline-flex min-h-[34px] items-center rounded-xl border border-border/80 bg-surface px-3.5 py-1.5 text-xs font-semibold text-textSecondary transition-colors hover:bg-canvas hover:text-textPrimary cursor-pointer"
            onClick={() => {
              if (target) {
                setForm(null);
              } else {
                setForm(null);
                onAddOpenChange?.(false);
              }
            }}
          >
            Close
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      {!hideAddButton && data.canPublish && (
        <button
          type="button"
          className={action}
          onClick={() => {
            setError("");
            setConfirm(null);
            if (onAddOpenChange) {
              onAddOpenChange(!isAddingNew);
            } else {
              setForm(form === "new" ? null : "new");
            }
          }}
        >
          Add Lecture
        </button>
      )}
      {error && <p role="alert" className="text-sm text-warning">{error}</p>}
      {notice && !error && <p role="status" className="text-sm text-textSecondary">{notice}</p>}
      {isAddingNew && renderLectureForm()}
      {sessions.length === 0 && (
        <div className="space-y-2.5 rounded-2xl border border-border/70 bg-surface p-8 text-center shadow-2xs">
          <KyuMascot pose="calendar" size={48} className="mx-auto" />
          <p className="text-sm font-bold text-textPrimary">No lectures scheduled for {courseCode}</p>
          <p className="text-xs text-muted">Lectures appear here when your instructor publishes them.</p>
        </div>
      )}
      {[{ label: "Upcoming", rows: upcoming }, { label: "Previous lectures", rows: previous }].map(({ label, rows }) => rows.length > 0 && (
        <section key={label} className="space-y-3" aria-label={label}>
          <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider text-textSecondary">
            <span>{label} · {rows.length}</span>
            <span className="font-medium normal-case tracking-normal">Manila time</span>
          </div>
          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-2xs">
            {rows.map(lecture => {
              const record = byId.get(lecture.id);
              const isEditingThis = Boolean(editing && record && editing.id === record.id);
              const isCancellingThis = Boolean(confirm && record && confirm.id === record.id);
              const canManage = Boolean(
                record && record.instructor_id === owner && data.canPublish && record.status === "published"
              );
              // A lecture that was recorded already happened, so it can be renamed but never cancelled.
              const canCancel = canManage && !record?.recorded;
              return (
                <div key={lecture.id}>
                  <LectureRow
                    lecture={lecture}
                    courseBaseHref={courseBaseHref}
                    editingActive={isEditingThis}
                    cancellingActive={isCancellingThis}
                    onEdit={
                      canManage && record
                        ? () => {
                            setConfirm(null);
                            onAddOpenChange?.(false);
                            setError("");
                            setForm(isEditingThis ? null : record);
                          }
                        : undefined
                    }
                    onCancel={
                      canCancel && record
                        ? () => {
                            setForm(null);
                            onAddOpenChange?.(false);
                            setError("");
                            setConfirm(isCancellingThis ? null : record);
                          }
                        : undefined
                    }
                  />
                  {isEditingThis && editing && renderLectureForm(editing)}
                  {isCancellingThis && confirm && (
                    <div className="space-y-3 border-t border-warning/20 bg-warning/5 px-4 pb-4 pt-3.5">
                      <p className="text-xs sm:text-sm font-medium text-textPrimary">
                        Cancel <span className="font-bold">{confirm.title}</span>? Students will lose access to this lecture.
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          className={action}
                          disabled={busy}
                          onClick={() => void hold(path + "/" + confirm.id, { action: "cancel" })}
                        >
                          {busy ? "Cancelling…" : "Cancel lecture"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          className="inline-flex min-h-[34px] items-center rounded-xl border border-border/80 bg-surface px-3.5 py-1.5 text-xs font-semibold text-textSecondary transition-colors hover:bg-canvas hover:text-textPrimary cursor-pointer"
                          onClick={() => setConfirm(null)}
                        >
                          Keep lecture
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
