"use client";

import { useEffect, useState } from "react";
import { SoftVideoIcon } from "@/components/atoms";
import { lectureFormValues, presentLecture } from "@/features/lectures/presentation";
import type { Lecture, LectureListData } from "@/features/lectures/domain";
import { workspaceApi } from "@/features/personal-tasks/client";
import { LectureRow } from "./lecture-row";

const field = "w-full min-h-[40px] rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-textPrimary";
const action = "rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text disabled:opacity-50";

export function LectureList({ owner, courseId, courseCode, data, onChange }: {
  owner: string; courseId: string; courseCode: string; data: LectureListData;
  onChange: () => void;
}) {
  const [form, setForm] = useState<Lecture | "new" | null>(null);
  const [confirm, setConfirm] = useState<Lecture | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const path = "/api/lectures/" + courseId;
  const editing = form && form !== "new" ? form : undefined;
  const values = lectureFormValues(editing);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = Object.fromEntries(new FormData(event.currentTarget));
    hold(editing ? path + "/" + editing.id : path, editing ? { ...draft, action: "edit" } : draft);
  }
  async function hold(target: string, payload: object) {
    setBusy(true);
    setError("");
    try {
      await workspaceApi(owner, target, "POST", payload);
      setForm(null);
      setConfirm(null);
      onChange();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The lecture could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!form && !confirm) return;
    function close(event: KeyboardEvent) {
      if (event.key !== "Escape" || busy) return;
      setForm(null);
      setConfirm(null);
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [form, confirm, busy]);

  const byId = new Map(data.lectures.map(lecture => [lecture.id, lecture]));
  const sessions = data.lectures.map(lecture => presentLecture(lecture, courseId));
  const upcoming = sessions.filter(lecture => lecture.phase === "scheduled").reverse();
  const previous = sessions.filter(lecture => lecture.phase !== "scheduled");

  return (
    <div className="space-y-4">
      {data.canPublish && <button type="button" className={action} onClick={() => { setError(""); setForm("new"); }}>Add Lecture</button>}
      {error && <p role="alert" className="text-sm text-warning">{error}</p>}
      {form && (
        <form key={editing?.id ?? "new"} onSubmit={save} className="space-y-3 rounded-2xl border border-border bg-surface p-4">
          <h3 className="text-sm font-bold">{editing ? "Edit lecture" : "Add lecture"}</h3>
          <label className="block space-y-1 text-xs">Title<input name="title" required maxLength={160} defaultValue={values.title} className={field} /></label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block min-w-0 space-y-1 text-xs">Date (Manila)<input name="date" type="date" required defaultValue={values.date} className={field} /></label>
            <label className="block min-w-0 space-y-1 text-xs">Start time<input name="start" type="time" required defaultValue={values.start} className={field} /></label>
            <label className="block min-w-0 space-y-1 text-xs">End time (optional)<input name="end" type="time" defaultValue={values.end} className={field} /></label>
          </div>
          <label className="block space-y-1 text-xs">Google Meet link<input name="meetUrl" type="url" required defaultValue={values.meetUrl} className={field} /></label>
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className={action}>{busy ? "Saving…" : editing ? "Save changes" : "Publish"}</button>
            <button type="button" disabled={busy} className="text-xs font-semibold text-link" onClick={() => setForm(null)}>Close</button>
          </div>
        </form>
      )}
      {confirm && (
        <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
          <p className="text-sm">Cancel {confirm.title}? Students will lose access to this lecture.</p>
          <div className="flex gap-3">
            <button type="button" className={action} disabled={busy} onClick={() => void hold(path + "/" + confirm.id, { action: "cancel" })}>Cancel lecture</button>
            <button type="button" disabled={busy} className="text-xs font-semibold text-link" onClick={() => setConfirm(null)}>Keep lecture</button>
          </div>
        </div>
      )}
      {sessions.length === 0 && (
        <div className="space-y-2.5 rounded-2xl border border-border/70 bg-surface p-8 text-center shadow-2xs">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-border bg-button-secondary text-textSecondary"><SoftVideoIcon className="h-5 w-5" /></div>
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
          <div className="divide-y divide-border rounded-2xl border border-border/70 bg-surface shadow-2xs">
            {rows.map(lecture => {
              const record = byId.get(lecture.id);
              return <div key={lecture.id}>
                <LectureRow lecture={lecture} />
                {record && record.instructor_id === owner && data.canPublish && record.status === "published" && !record.capture_started_at && (
                  <div className="flex gap-3 px-4 pb-3 text-xs font-semibold text-link">
                    <button type="button" onClick={() => { setConfirm(null); setForm(record); }}>Edit</button>
                    <button type="button" onClick={() => { setForm(null); setConfirm(record); }}>Cancel</button>
                  </div>
                )}
              </div>;
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
