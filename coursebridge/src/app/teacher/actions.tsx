"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, Drawer, Field, useToast } from "@/components/client";
import { IPlus, IUpload } from "@/components/icons";

type Errors = Record<string, string>;
type CourseOpt = { id: string; code: string; title: string };

function useMutation() {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  async function run<T>(fn: () => Promise<{ ok: true; data: T } | { ok: false; message: string; fields?: Errors }>, done: string, after?: (d: T) => void) {
    setBusy(true); setErrors({}); setFormError(null);
    const r = await fn();
    setBusy(false);
    if (!r.ok) { setErrors(r.fields ?? {}); setFormError(r.message); return false; }
    toast(done); after?.(r.data); router.refresh();
    return true;
  }
  return { busy, errors, formError, run, setErrors, setFormError };
}

/** <input type=datetime-local> value in local time. */
const localInput = (iso?: string) => {
  const d = iso ? new Date(iso) : new Date(Date.now() + 7 * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// ── Classes ─────────────────────────────────────────────────────────────────

export function ClassDrawerButton({ course, label = "New class", primary = false }: {
  course?: { id: string; title: string; code: string; section: string; description: string; status: string }; label?: string; primary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const m = useMutation();
  const close = () => setOpen(false);
  return (
    <>
      <button className={`btn${primary ? " btn-primary" : ""}${course ? " btn-sm" : ""}`} onClick={() => setOpen(true)}>{!course && <IPlus />}{label}</button>
      {open && (
        <Drawer title={course ? "Edit class" : "New class"} sub="Practice class in Simulated Microsoft Teams." onClose={close}
          footer={<><button className="btn btn-ghost" onClick={close}>Cancel</button><button className="btn btn-primary" form="class-form" disabled={m.busy}>{course ? "Save changes" : "Create class"}</button></>}>
          <form id="class-form" style={{ display: "contents" }} onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            const body = { title: f.title, code: f.code.toUpperCase(), section: f.section, description: f.description };
            m.run(() => course ? api("PATCH", `/api/v1/teacher/courses/${course.id}`, body) : api("POST", "/api/v1/teacher/courses", body),
              course ? "Class updated." : "Class created with a new join code.", () => close());
          }}>
            {m.formError && <div className="form-err" role="alert">{m.formError}</div>}
            <Field id="c-title" label="Title" error={m.errors.title}><input id="c-title" name="title" className={`input${m.errors.title ? " bad" : ""}`} required maxLength={200} defaultValue={course?.title} /></Field>
            <div className="row2">
              <Field id="c-code" label="Code" hint="A-Z, 0-9 and dashes" error={m.errors.code}><input id="c-code" name="code" className={`input${m.errors.code ? " bad" : ""}`} required pattern="[A-Za-z0-9-]{2,12}" defaultValue={course?.code} /></Field>
              <Field id="c-section" label="Section" error={m.errors.section}><input id="c-section" name="section" className="input" required maxLength={60} defaultValue={course?.section} /></Field>
            </div>
            <Field id="c-desc" label="Description" optional><textarea id="c-desc" name="description" className="input" maxLength={2000} defaultValue={course?.description} /></Field>
          </form>
        </Drawer>
      )}
    </>
  );
}

export function ArchiveClassButton({ id, status }: { id: string; status: string }) {
  const m = useMutation();
  const archive = status === "active";
  return (
    <button className={`btn btn-sm${archive ? " btn-danger" : ""}`} disabled={m.busy}
      onClick={() => (!archive || confirm("Archive this class? Students will no longer see it.")) && m.run(() => api("PATCH", `/api/v1/teacher/courses/${id}`, { status: archive ? "archived" : "active" }), archive ? "Class archived." : "Class restored.")}>
      {archive ? "Archive" : "Restore"}
    </button>
  );
}

export function JoinCodeBox({ id, code }: { id: string; code: string }) {
  const m = useMutation();
  const toast = useToast();
  return (
    <div className="code-box" aria-label="Join code">
      <span className="code">{code}</span>
      <button className="btn btn-sm btn-ghost" onClick={async () => { try { await navigator.clipboard.writeText(code); toast("Join code copied."); } catch { toast("Copy failed — select the code instead."); } }}>Copy</button>
      <button className="btn btn-sm btn-ghost" disabled={m.busy} onClick={() => confirm("Generate a new join code? The old one stops working.") && m.run(() => api("POST", `/api/v1/teacher/courses/${id}/join-code`), "New join code generated.")}>New code</button>
    </div>
  );
}

// ── Assignments ─────────────────────────────────────────────────────────────

export type AssignmentLite = { id: string; courseId: string; title: string; description: string; dueAt: string; maxPoints: number | null; state: string; version: number; attachmentRefs: string[] };

export function AssignmentDrawerButton({ courses, assignment, defaultCourseId, label, primary = true, small = false }: {
  courses: CourseOpt[]; assignment?: AssignmentLite; defaultCourseId?: string; label?: string; primary?: boolean; small?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const m = useMutation();
  const close = () => setOpen(false);
  const editing = !!assignment;
  const submit = (publish: boolean) => (e: React.MouseEvent) => {
    e.preventDefault();
    const form = (e.currentTarget as HTMLButtonElement).form!;
    if (!form.reportValidity()) return;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const due = new Date(f.dueAt);
    const body = {
      title: f.title, description: f.description, dueAt: Number.isNaN(due.getTime()) ? f.dueAt : due.toISOString(),
      maxPoints: f.maxPoints === "" ? null : Number(f.maxPoints),
      attachmentRefs: f.refs ? f.refs.split("\n").map((s) => s.trim()).filter(Boolean) : [],
    };
    if (editing) {
      m.run(() => api("PATCH", `/api/v1/teacher/assignments/${assignment.id}`, body, { "If-Match": String(assignment.version) }),
        "Saved. Students see the update on their next sync.", () => close());
    } else {
      m.run(() => api("POST", "/api/v1/teacher/assignments", { ...body, courseId: f.courseId, publish }),
        publish ? "Published to students." : "Saved as a draft.", () => close());
    }
  };
  return (
    <>
      <button className={`btn${primary ? " btn-primary" : ""}${small ? " btn-sm" : ""}`} onClick={() => setOpen(true)}>{!editing && <IPlus />}{label ?? (editing ? "Edit" : "Create assignment")}</button>
      {open && (
        <Drawer title={editing ? "Edit assignment" : "Create assignment"}
          sub={editing ? `Version ${assignment.version} · edits update this assignment in place` : "Save as a draft or publish to students right away."}
          onClose={close}
          footer={editing
            ? <><button className="btn btn-ghost" onClick={close}>Cancel</button><button className="btn btn-primary" form="asg-form" onClick={submit(false)} disabled={m.busy}>Save changes</button></>
            : <><button className="btn btn-ghost" onClick={close}>Cancel</button><button className="btn" form="asg-form" onClick={submit(false)} disabled={m.busy}>Save draft</button><button className="btn btn-primary" form="asg-form" onClick={submit(true)} disabled={m.busy}>Publish</button></>}>
          <form id="asg-form" style={{ display: "contents" }} onSubmit={(e) => e.preventDefault()}>
            {m.formError && <div className="form-err" role="alert">{m.formError}</div>}
            {!editing && (
              <Field id="a-class" label="Class">
                <select id="a-class" name="courseId" className="input full" defaultValue={defaultCourseId ?? courses[0]?.id} required>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}
                </select>
              </Field>
            )}
            <Field id="a-title" label="Title" error={m.errors.title}><input id="a-title" name="title" className={`input${m.errors.title ? " bad" : ""}`} required maxLength={300} defaultValue={assignment?.title} /></Field>
            <Field id="a-desc" label="Instructions" optional><textarea id="a-desc" name="description" className="input" maxLength={10000} defaultValue={assignment?.description} /></Field>
            <div className="row2">
              <Field id="a-due" label="Due" hint="Your local time" error={m.errors.dueAt}><input id="a-due" name="dueAt" type="datetime-local" className={`input${m.errors.dueAt ? " bad" : ""}`} required defaultValue={localInput(assignment?.dueAt)} /></Field>
              <Field id="a-pts" label="Points" optional error={m.errors.maxPoints}><input id="a-pts" name="maxPoints" type="number" min={0} max={1000} className="input" defaultValue={assignment?.maxPoints ?? ""} /></Field>
            </div>
            <Field id="a-refs" label="Attachment references" optional hint="One per line, e.g. a material title"><textarea id="a-refs" name="refs" className="input" style={{ minHeight: 70 }} defaultValue={assignment?.attachmentRefs.join("\n")} /></Field>
          </form>
        </Drawer>
      )}
    </>
  );
}

export function TransitionButton({ id, transition, label, danger = false }: { id: string; transition: "publish" | "archive" | "restore"; label: string; danger?: boolean }) {
  const m = useMutation();
  return (
    <>
      <button className={`btn btn-sm${danger ? " btn-danger" : transition === "publish" ? " btn-primary" : ""}`} disabled={m.busy}
        onClick={() => m.run(() => api("POST", `/api/v1/teacher/assignments/${id}/${transition}`), transition === "publish" ? "Published to students." : transition === "archive" ? "Archived. Students no longer see it." : "Restored as a draft.")}>
        {label}
      </button>
      {m.formError && <span className="err" role="alert">{m.formError}</span>}
    </>
  );
}

export type RosterRow = {
  student: { id: string; displayName: string }; status: string;
  submission: null | { id: string; status: string; submittedAt: string | null; late: boolean; version: number;
    feedback: { text: string; at: string } | null; grade: { score: number; maxPoints: number } | null;
    attachment: { fileName: string; mimeType: string; sizeBytes: number; sha256: string } | null };
};

export function ReviewButton({ row, title, label, primary, maxPoints }: {
  row: RosterRow; title: string; label: string; primary: boolean; maxPoints: number | null;
}) {
  const [open, setOpen] = useState(false);
  const m = useMutation();
  const close = () => setOpen(false);
  const sub = row.submission;
  const canReturn = sub?.status === "turned_in";
  return (
    <>
      <button className={`btn btn-sm${primary ? " btn-primary" : ""}`} onClick={() => setOpen(true)}>{label}</button>
      {open && (
        <Drawer title={row.student.displayName} sub={title} onClose={close}
          footer={<><button className="btn btn-ghost" onClick={close}>Close</button>{canReturn && <button className="btn btn-primary" form="rev-form" disabled={m.busy}>{maxPoints === null ? "Return with feedback" : "Send grade"}</button>}</>}>
          {sub?.attachment ? (
            <>
              <span className="sim-label">Simulated submission</span>
              <div className="file">
                <span className="ftag">{sub.attachment.fileName.split(".").pop()?.toUpperCase()}</span>
                <div className="file-t"><strong>{sub.attachment.fileName}</strong><span>{(sub.attachment.sizeBytes / 1024).toFixed(1)} KB{sub.late ? " · late" : ""}</span></div>
                <a className="btn btn-sm" href={`/api/v1/teacher/submissions/${sub.id}/file`}>Download</a>
              </div>
              <div className="dl">
                <div className="dl-r"><span>Submission ID</span><span className="mono">{sub.id}</span></div>
                <div className="dl-r"><span>SHA-256</span><span className="mono">{sub.attachment.sha256.slice(0, 16)}…</span></div>
              </div>
            </>
          ) : <div className="note">No file has been turned in.</div>}
          {sub?.grade && <div className="dl-r"><span>Grade</span><strong>{sub.grade.score} / {sub.grade.maxPoints}</strong></div>}
          {sub?.status === "returned" && sub.feedback && (
            <div className="fb"><span className="label">Returned feedback</span><p>{sub.feedback.text}</p></div>
          )}
          {canReturn && (
            <form id="rev-form" style={{ display: "contents" }} onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const feedback = String(form.get("feedback") ?? "").trim();
              if (maxPoints === null && !feedback) {
                m.setErrors({ feedback: "Add brief feedback before returning." });
                return;
              }
              const payload = maxPoints === null
                ? { feedback }
                : { feedback, grade: Number(form.get("grade")), submissionVersion: sub.version };
              m.run(() => api("POST", `/api/v1/teacher/submissions/${sub.id}/return`, payload),
                `Returned to ${row.student.displayName}.`, close);
            }}>
              {m.formError && <div className="form-err" role="alert">{m.formError}</div>}
              {maxPoints !== null && (
                <Field id="r-grade" label={`Grade out of ${maxPoints}`} error={m.errors.grade}>
                  <input className="input" id="r-grade" name="grade" type="number" min={0} max={maxPoints} step="0.01" required />
                </Field>
              )}
              <Field id="r-fb" label="Feedback" error={m.errors.feedback}><textarea id="r-fb" name="feedback" className={`input${m.errors.feedback ? " bad" : ""}`} style={{ minHeight: 100 }} maxLength={4000} placeholder="Brief, specific feedback for the student" /></Field>
              <div className="note">The student can see the grade and any feedback in Simulated Microsoft Teams after you return the work.</div>
            </form>
          )}
        </Drawer>
      )}
    </>
  );
}

// ── Materials ───────────────────────────────────────────────────────────────

export function MaterialDrawerButton({ courseId, assignments }: { courseId: string; assignments: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("pdf");
  const [picked, setPicked] = useState<File | null>(null);
  const m = useMutation();
  const close = () => { setOpen(false); setPicked(null); };
  const isLink = category === "link";
  return (
    <>
      <button className="btn btn-primary" onClick={() => setOpen(true)}><IPlus />Add material</button>
      {open && (
        <Drawer title="Add material" sub="Files are stored privately; enrolled students download through Simulated Microsoft Teams." onClose={close}
          footer={<><button className="btn btn-ghost" onClick={close}>Cancel</button><button className="btn btn-primary" form="mat-form" disabled={m.busy}>Add material</button></>}>
          <form id="mat-form" style={{ display: "contents" }} onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            f.set("courseId", courseId);
            if (!f.get("assignmentId")) f.delete("assignmentId");
            if (isLink) {
              const body = Object.fromEntries(f) as Record<string, string>;
              m.run(() => api("POST", "/api/v1/teacher/materials", body), "Link added.", () => close());
            } else {
              if (!picked) { m.setErrors({ file: "Choose a PDF, DOCX or PPTX file." }); return; }
              f.set("file", picked);
              m.run(() => api("POST", "/api/v1/teacher/materials", f), "Material uploaded.", () => close());
            }
          }}>
            {m.formError && <div className="form-err" role="alert">{m.formError}</div>}
            <Field id="m-title" label="Title" error={m.errors.title}><input id="m-title" name="title" className="input" required maxLength={200} /></Field>
            <div className="row2">
              <Field id="m-cat" label="Type">
                <select id="m-cat" name="category" className="input full" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="pdf">PDF</option><option value="docx">DOCX</option><option value="pptx">PPTX</option><option value="syllabus">Syllabus</option><option value="link">Link</option>
                </select>
              </Field>
              <Field id="m-asg" label="Assignment" optional>
                <select id="m-asg" name="assignmentId" className="input full" defaultValue="">
                  <option value="">Course-wide</option>
                  {assignments.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                </select>
              </Field>
            </div>
            {isLink ? (
              <Field id="m-url" label="Link" hint="https only" error={m.errors.url}><input id="m-url" name="url" type="url" className="input" required placeholder="https://" /></Field>
            ) : (
              <Field id="m-file" label="File" error={m.errors.file} hint="PDF, DOCX or PPTX up to 10 MB">
                <label className="drop"><input id="m-file" className="sr" type="file" accept=".pdf,.docx,.pptx" onChange={(e) => setPicked(e.target.files?.[0] ?? null)} />
                  <span className="di"><IUpload /></span><strong>{picked ? picked.name : "Choose a file"}</strong><span>{picked ? `${(picked.size / 1024).toFixed(1)} KB` : "Stored in Simulated Microsoft Teams private storage"}</span></label>
              </Field>
            )}
            <Field id="m-desc" label="Description" optional><textarea id="m-desc" name="description" className="input" style={{ minHeight: 70 }} maxLength={2000} /></Field>
          </form>
        </Drawer>
      )}
    </>
  );
}

export function MaterialVersionButton({ id, isLink }: { id: string; isLink: boolean }) {
  const m = useMutation();
  if (isLink) return null;
  return (
    <label className="btn btn-sm" style={{ cursor: "pointer" }}>
      <input className="sr" type="file" accept=".pdf,.docx,.pptx" disabled={m.busy} onChange={(e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const f = new FormData(); f.set("file", file);
        m.run(() => api("PATCH", `/api/v1/teacher/materials/${id}`, f), "New version uploaded.");
        e.target.value = "";
      }} />
      New version
    </label>
  );
}

export function RemoveMaterialButton({ id, title }: { id: string; title: string }) {
  const m = useMutation();
  return (
    <button className="btn btn-sm btn-danger" disabled={m.busy}
      onClick={() => confirm(`Remove "${title}"? Its version history is kept for audit.`) && m.run(() => api("DELETE", `/api/v1/teacher/materials/${id}`), "Material removed.")}>
      Remove
    </button>
  );
}

// ── Announcements ───────────────────────────────────────────────────────────

export function AnnouncementDrawerButton({ courseId, announcement }: { courseId: string; announcement?: { id: string; title: string; body: string } }) {
  const [open, setOpen] = useState(false);
  const m = useMutation();
  const close = () => setOpen(false);
  return (
    <>
      <button className={`btn${announcement ? " btn-sm" : " btn-primary"}`} onClick={() => setOpen(true)}>{!announcement && <IPlus />}{announcement ? "Edit" : "New announcement"}</button>
      {open && (
        <Drawer title={announcement ? "Edit announcement" : "New announcement"} sub="Visible to enrolled students right away." onClose={close}
          footer={<><button className="btn btn-ghost" onClick={close}>Cancel</button><button className="btn btn-primary" form="ann-form" disabled={m.busy}>{announcement ? "Save" : "Publish"}</button></>}>
          <form id="ann-form" style={{ display: "contents" }} onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            m.run(() => announcement ? api("PATCH", `/api/v1/teacher/announcements/${announcement.id}`, f) : api("POST", "/api/v1/teacher/announcements", { ...f, courseId }),
              announcement ? "Announcement updated." : "Announcement published.", () => close());
          }}>
            {m.formError && <div className="form-err" role="alert">{m.formError}</div>}
            <Field id="n-title" label="Title" error={m.errors.title}><input id="n-title" name="title" className="input" required maxLength={200} defaultValue={announcement?.title} /></Field>
            <Field id="n-body" label="Message" error={m.errors.body}><textarea id="n-body" name="body" className="input" required maxLength={4000} defaultValue={announcement?.body} /></Field>
          </form>
        </Drawer>
      )}
    </>
  );
}
