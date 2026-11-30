"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, FilePlus2 } from "lucide-react";
import { useStudent } from "@/components/auth/student-provider";
import { SoftCloseIcon } from "@/components/atoms";
import { SoftDropdown, type DropdownOption } from "@/components/molecules";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import {
  ASSIGNMENT_POINTS_MAX, ASSIGNMENT_TITLE_MAX, type TeacherAssignmentReceipt,
} from "@/features/teaching/assignment-draft";
import { useAcademicStore } from "@/stores/academic-store";

const PERMISSION_CODES = new Set(["TEACHER_PERMISSION_REQUIRED", "RECONNECT_REQUIRED"]);
const inputClass = "w-full min-h-[44px] rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-faint transition-all focus:border-accent-primary focus:outline-hidden focus:ring-2 focus:ring-focus-ring/15";

/** Home card for accounts that teach a connected Google Classroom class. Posts Kyu-created assignments students can turn in from Kyu. */
export function TeacherAssignmentCard() {
  const courses = useAcademicStore(state => state.courses);
  const teaching = courses.filter(course => course.classroomRole === "teacher" && !course.stale && !course.isDemo);
  const [open, setOpen] = useState(false);
  if (!teaching.length) return null;
  return (
    <section aria-labelledby="teacher-assignments-title" className="flex flex-col gap-4 rounded-3xl border border-hairline bg-surface p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <FilePlus2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 id="teacher-assignments-title" className="text-sm font-bold tracking-tight text-ink">Post a Classroom assignment</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Assignments you post here appear in Google Classroom, and students can turn them in from Kyu.
          </p>
        </div>
      </div>
      <button type="button" onClick={() => setOpen(true)}
        className="min-h-[44px] shrink-0 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-text shadow-xs transition-all hover:brightness-110 cursor-pointer">
        New assignment
      </button>
      {open && <TeacherAssignmentForm courses={teaching} onClose={() => setOpen(false)} />}
    </section>
  );
}

export function TeacherAssignmentForm({ courses, defaultCourseId, onClose }: {
  courses: { id: string; name: string; section?: string }[]; defaultCourseId?: string; onClose: () => void;
}) {
  const student = useStudent();
  const [courseId, setCourseId] = useState(
    (defaultCourseId && courses.some(c => c.id === defaultCourseId) ? defaultCourseId : courses[0]?.id) ?? ""
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [due, setDue] = useState("");
  const [points, setPoints] = useState("100");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; permission: boolean } | null>(null);
  const [receipt, setReceipt] = useState<TeacherAssignmentReceipt | null>(null);
  const postRequest = useRef<{ id: string; draft: string } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const close = useCallback(() => { if (!pending) onClose(); }, [pending, onClose]);

  useEffect(() => {
    const previous = document.activeElement;
    titleRef.current?.focus();
    const keydown = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); close(); } };
    window.addEventListener("keydown", keydown);
    return () => { window.removeEventListener("keydown", keydown); if (previous instanceof HTMLElement) previous.focus(); };
  }, [close]);

  const options: DropdownOption[] = courses.map(course => ({
    value: course.id, label: course.section ? `${course.name} · ${course.section}` : course.name,
  }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setError(null);
    try {
      const draft = {
        courseId, title: title.trim(), description: description.trim(),
        // Deadlines in Kyu are Asia/Manila wall-clock times.
        dueAt: due ? new Date(`${due}:00+08:00`).toISOString() : null,
        maxPoints: points === "" ? null : Number(points),
      };
      const serialized = JSON.stringify(draft);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(serialized));
      const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      const storageKey = ["kyu", "teacher-post", student.id, fingerprint].join(":");
      let savedId: string | null = null;
      try { savedId = sessionStorage.getItem(storageKey); } catch {}
      const requestId = isUuid(savedId) ? savedId
        : postRequest.current?.draft === fingerprint ? postRequest.current.id : crypto.randomUUID();
      postRequest.current = { id: requestId, draft: fingerprint };
      try { sessionStorage.setItem(storageKey, requestId); } catch {}
      const result = await workspaceApi(student.id, "/api/teaching/assignments", "POST", {
        ...draft, requestId,
      }, 30000);
      if (!isObject(result) || typeof result.workId !== "string") throw new Error("Google Classroom did not confirm the assignment.");
      postRequest.current = null;
      try {
        if (sessionStorage.getItem(storageKey) === requestId) sessionStorage.removeItem(storageKey);
      } catch {}
      setReceipt(result as TeacherAssignmentReceipt);
      void useAcademicStore.getState().loadTasks();
    } catch (failure) {
      const code = failure instanceof TaskApiError ? failure.code : "";
      setError({
        message: failure instanceof Error ? failure.message : "The assignment could not be posted.",
        permission: PERMISSION_CODES.has(code),
      });
    } finally {
      setPending(false);
    }
  }

  async function allowPosting() {
    setPending(true);
    try {
      const result = await workspaceApi(student.id, "/api/connections/google/authorize?mode=assignments", "POST", undefined, 20000);
      if (!isObject(result) || typeof result.authorizationUrl !== "string" ||
        new URL(result.authorizationUrl).origin !== "https://accounts.google.com") throw new Error("Google authorization could not be started.");
      window.location.assign(result.authorizationUrl);
    } catch (failure) {
      setError({ message: failure instanceof Error ? failure.message : "Google authorization could not be started.", permission: true });
      setPending(false);
    }
  }

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="teacher-assignment-title"
      className="fixed inset-0 z-[70] flex flex-col items-center overflow-y-auto overscroll-contain p-3 sm:p-4 bg-ink/30 backdrop-blur-xs"
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="my-auto flex w-full max-w-lg max-h-[90dvh] flex-col overflow-hidden rounded-3xl border border-hairline bg-surface shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-hairline px-4 py-3.5 sm:px-6 sm:py-4 bg-canvas/30">
          <div className="min-w-0">
            <h2 id="teacher-assignment-title" className="text-base font-bold tracking-tight text-ink">New Classroom assignment</h2>
            <p className="mt-0.5 text-xs text-muted leading-normal">Published to Google Classroom right away. Students can turn it in from Kyu.</p>
          </div>
          <button type="button" onClick={close} aria-label="Close dialog"
            className="flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 shrink-0 items-center justify-center rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-focus-ring cursor-pointer">
            <SoftCloseIcon className="h-4 w-4" />
          </button>
        </div>

        {receipt ? (
          <div className="space-y-4 p-4 sm:p-6 text-xs">
            <div role="status" className="rounded-xl bg-success-bg p-3.5">
              <h3 className="text-sm font-bold text-success">Posted to Google Classroom</h3>
              <p className="mt-0.5 text-success">“{receipt.title}” is published. Students see it in Kyu after their next sync.</p>
            </div>
            <div className="flex flex-wrap-reverse items-center justify-end gap-2.5 pt-3 border-t border-hairline">
              <button type="button" onClick={onClose}
                className="min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-muted hover:bg-canvas hover:text-ink transition-colors cursor-pointer">Done</button>
              {receipt.alternateLink && (
                <a href={receipt.alternateLink} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-text shadow-xs hover:brightness-110">
                  Open in Google Classroom <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={submit} aria-busy={pending} className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-4 sm:p-6 text-xs">
            <fieldset disabled={pending} className="space-y-4">
              <div className="space-y-1.5 min-w-0">
                <span className="block font-semibold text-ink text-xs">Class <span className="text-danger">*</span></span>
                <SoftDropdown label="Select class" value={courseId} options={options} onChange={setCourseId} fullWidth
                  className="min-h-[44px] py-2.5 bg-surface border-hairline" menuClassName="max-w-full" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="teacher-assignment-name" className="block font-semibold text-ink text-xs">Title <span className="text-danger">*</span></label>
                <input ref={titleRef} id="teacher-assignment-name" type="text" required maxLength={ASSIGNMENT_TITLE_MAX}
                  placeholder="What should students turn in?" value={title} onChange={event => setTitle(event.target.value)} className={inputClass} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="teacher-assignment-instructions" className="block font-semibold text-ink text-xs">Instructions (optional)</label>
                <textarea id="teacher-assignment-instructions" rows={4} value={description} onChange={event => setDescription(event.target.value)}
                  className={inputClass + " resize-y"} placeholder="What to submit and how it will be checked." />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_7rem]">
                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="teacher-assignment-due" className="block font-semibold text-ink text-xs">Due (optional)</label>
                  <input id="teacher-assignment-due" type="datetime-local" value={due} onChange={event => setDue(event.target.value)}
                    className={inputClass + " cursor-pointer"} />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="teacher-assignment-points" className="block font-semibold text-ink text-xs">Points</label>
                  <input id="teacher-assignment-points" type="number" inputMode="numeric" min={0} max={ASSIGNMENT_POINTS_MAX} step={1}
                    value={points} onChange={event => setPoints(event.target.value)} className={inputClass} placeholder="Ungraded" aria-describedby="teacher-assignment-points-help" />
                  <p id="teacher-assignment-points-help" className="text-[11px] text-muted">Give scores in Google Classroom.</p>
                </div>
              </div>
              <p className="text-[11px] text-muted">Due times use Asia/Manila. Students turn in one PDF or DOCX up to 2 MB from Kyu, or any file in Classroom.</p>

              {error && (
                <div role="alert" className="space-y-2 rounded-xl border border-warning-border bg-warning-bg p-3 text-warning">
                  <p>{error.message}</p>
                  {error.permission && (
                    <button type="button" onClick={allowPosting}
                      className="min-h-[44px] rounded-xl border border-hairline bg-surface px-3 py-2 font-semibold text-link hover:bg-canvas cursor-pointer">
                      Allow posting in Google Classroom
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap-reverse sm:flex-row items-center justify-end gap-2.5 sm:gap-3 pt-3 border-t border-hairline">
                <button type="button" onClick={close}
                  className="min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-muted hover:bg-canvas hover:text-ink transition-colors cursor-pointer">Cancel</button>
                <button type="submit" disabled={pending || !title.trim() || !courseId}
                  className="min-h-[44px] flex-1 sm:flex-initial rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-text shadow-xs transition-all hover:brightness-110 disabled:opacity-40 disabled:pointer-events-none cursor-pointer">
                  {pending ? "Posting…" : "Post assignment"}
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </div>
    </div>
  );
}
