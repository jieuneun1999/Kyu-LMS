"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, useToast } from "@/components/client";
import { ICheck, IClose, IUpload } from "@/components/icons";

export function JoinForm() {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="join" onSubmit={async (e) => {
      e.preventDefault();
      const code = String(new FormData(e.currentTarget).get("joinCode") ?? "").trim().toUpperCase();
      if (!/^[A-Z2-9]{6}$/.test(code)) { setError("Join codes are 6 letters or digits."); return; }
      setBusy(true); setError(null);
      const r = await api<{ course: { code: string } }>("POST", "/api/v1/student/enrollments", { joinCode: code });
      setBusy(false);
      if (!r.ok) { setError(r.message); return; }
      toast(`Joined ${r.data.course.code}.`);
      (e.target as HTMLFormElement).reset();
      router.refresh();
    }}>
      <label className="sr" htmlFor="join">Join code</label>
      <input id="join" name="joinCode" className={`input${error ? " bad" : ""}`} placeholder="ABC123" maxLength={6} autoComplete="off" aria-invalid={!!error} />
      <button className="btn btn-primary" disabled={busy}>Join class</button>
      {error && <span className="err" role="alert" style={{ flexBasis: "100%" }}>{error}</span>}
    </form>
  );
}

type Sub = {
  id: string; status: "assigned" | "turned_in" | "returned"; submittedAt: string | null; late: boolean;
  grade: { score: number; maxPoints: number } | null;
  feedback: { text: string; at: string } | null; attachment: { fileName: string; mimeType: string; sizeBytes: number; sha256: string } | null;
};

const ACCEPT = ".pdf,.docx,.pptx";
const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;

/** Attach → Confirm → Turned in. The file bytes are uploaded to CourseBridge private storage. */
export function TurnIn({ assignmentId, title, sub, maxBytes, fmt }: { assignmentId: string; title: string; sub: Sub | null; maxBytes: number; fmt: { submitted?: string; returned?: string } }) {
  const router = useRouter();
  const toast = useToast();
  const [picked, setPicked] = useState<File | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef<string | null>(null);
  const done = sub && sub.status !== "assigned";
  const step = done ? 3 : confirming ? 2 : 1;
  const steps: [string, number][] = [["Attach", 1], ["Confirm", 2], [sub?.status === "returned" ? "Returned" : "Turned in", 3]];

  const pick = (f: File | null) => {
    setError(null); setConfirming(false); key.current = null;
    if (f && !/\.(pdf|docx|pptx)$/i.test(f.name)) { setError("Choose a PDF, DOCX or PPTX file."); return; }
    if (f && f.size > maxBytes) { setError(`Files must be ${Math.round(maxBytes / 1048576)} MB or smaller.`); return; }
    setPicked(f);
  };
  const turnIn = async () => {
    if (!picked) return;
    setBusy(true); setError(null);
    key.current ??= crypto.randomUUID().replace(/-/g, "");
    const f = new FormData(); f.set("assignmentId", assignmentId); f.set("file", picked);
    const r = await api<{ submission: Sub }>("POST", "/api/v1/student/session-submissions", f, { "Idempotency-Key": key.current });
    setBusy(false);
    if (!r.ok) { setError(r.message); setConfirming(false); return; }
    setPicked(null); setConfirming(false); key.current = null;
    toast("Turned in (simulated).");
    router.refresh();
  };
  const undo = async () => {
    if (!sub) return;
    setBusy(true);
    const r = await api("POST", `/api/v1/student/session-submissions/${sub.id}/unsubmit`);
    setBusy(false);
    if (!r.ok) { setError(r.message); return; }
    toast("Turn in undone. You can attach a different file.");
    router.refresh();
  };

  return (
    <div className="card-b" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="steps" aria-label="Submission progress">
        {steps.map(([label, n], i) => (
          <span key={n} style={{ display: "contents" }}>
            <span className={`step${n < step || (n === 3 && done) ? " done" : n === step ? " cur" : ""}`}><i>{n < step || (n === 3 && done) ? <ICheck size={10} /> : n}</i>{label}</span>
            {i < 2 && <span className="step-bar" />}
          </span>
        ))}
      </div>
      {error && <div className="form-err" role="alert">{error}</div>}
      {!done && (
        <>
          {picked ? (
            <div className="file"><span className="ftag">{picked.name.split(".").pop()?.toUpperCase()}</span><div className="file-t"><strong>{picked.name}</strong><span>{kb(picked.size)}</span></div><button className="icon-btn" aria-label="Remove selected file" onClick={() => pick(null)}><IClose /></button></div>
          ) : (
            <label className="drop"><input className="sr" type="file" accept={ACCEPT} onChange={(e) => pick(e.target.files?.[0] ?? null)} /><span className="di"><IUpload /></span><strong>Attach a file</strong><span>PDF, DOCX or PPTX up to {Math.round(maxBytes / 1048576)} MB</span></label>
          )}
          {confirming ? (
            <div className="confirm" role="alertdialog" aria-label="Confirm simulated turn in">
              <strong style={{ fontSize: 14 }}>Turn in “{title}”?</strong>
              <span className="td-s">This uploads your file to CourseBridge and records a simulated submission. It is not sent to Microsoft Teams or any school system.</span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button className="btn btn-primary btn-sm" disabled={busy} onClick={turnIn}>{busy ? "Turning in…" : "Confirm turn in"}</button><button className="btn btn-sm btn-ghost" onClick={() => setConfirming(false)}>Cancel</button></div>
            </div>
          ) : (
            <button className="btn btn-primary btn-block" disabled={!picked} onClick={() => setConfirming(true)}>Turn in</button>
          )}
          <span className="hint">Simulated submission — CourseBridge Demo. Your teacher sees it in CourseBridge.</span>
        </>
      )}
      {done && sub && (
        <>
          <span className="sim-label">Simulated submission — CourseBridge Demo</span>
          {sub.attachment && <div className="file"><span className="ftag">{sub.attachment.fileName.split(".").pop()?.toUpperCase()}</span><div className="file-t"><strong>{sub.attachment.fileName}</strong><span>{kb(sub.attachment.sizeBytes)}{sub.late ? " · late" : ""}</span></div></div>}
          <div className="dl">
            <div className="dl-r"><span>Turned in</span><span>{fmt.submitted ?? "—"}</span></div>
            <div className="dl-r"><span>Submission ID</span><span className="mono">{sub.id.slice(0, 8)}…</span></div>
            {sub.attachment && <div className="dl-r"><span>SHA-256</span><span className="mono">{sub.attachment.sha256.slice(0, 12)}…</span></div>}
          </div>
          {sub.status === "returned" && sub.grade && (
            <div className="dl-r"><span>Grade</span><strong>{sub.grade.score} / {sub.grade.maxPoints}</strong></div>
          )}
          {sub.status === "returned" && sub.feedback && (
            <div className="fb"><span className="label">Feedback from your teacher</span><p>{sub.feedback.text}</p><span className="hint">Returned {fmt.returned} · synthetic demo data</span></div>
          )}
          {sub.status === "turned_in" && <button className="btn btn-block" disabled={busy} onClick={undo}>Undo turn in</button>}
        </>
      )}
    </div>
  );
}
