"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useStudent } from "@/components/auth/student-provider";
import { SoftExternalLinkIcon } from "@/components/atoms";
import { academicDate } from "@/features/academic-items/schedule";
import type { AcademicItem } from "@/features/academic-items/types";
import { workspaceApi } from "@/features/personal-tasks/client";
import { isObject } from "@/features/personal-tasks/contract";
import {
  GOOGLE_CAPABILITIES, GOOGLE_FILE_LIMIT, GOOGLE_SUBMISSION_STATES,
  type GoogleCapability, type GoogleSubmissionView,
} from "@/features/submissions/google-pilot";

const stateLabels: Record<string, string> = {
  NEW: "Not submitted",
  CREATED: "Not submitted",
  TURNED_IN: "Submitted",
  RETURNED: "Returned by your teacher",
  RECLAIMED_BY_STUDENT: "Reclaimed",
};

const reasons: Record<GoogleCapability, string> = {
  eligible: "",
  read_only: "Submit your work in Google Classroom.",
  wrong_account: "Use the Google account linked to this assignment.",
  reconnect_required: "Reconnect your Google account to check this assignment.",
  insufficient_scopes: "Allow Google Classroom and Drive access to attach and turn in work here.",
  not_developer_associated: "This assignment accepts submissions in Google Classroom.",
  unsupported_work_type: "Complete this type of coursework in Google Classroom.",
  already_submitted: "",
  closed_or_not_modifiable: "Open Google Classroom to check whether you can still make changes.",
  provider_unavailable: "Submission availability could not be verified.",
};

function parseView(value: unknown): GoogleSubmissionView {
  if (!isObject(value)) throw new Error(reasons.provider_unavailable);
  const capability = GOOGLE_CAPABILITIES.find(entry => entry === value.capability);
  const state = GOOGLE_SUBMISSION_STATES.find(entry => entry === value.state) ?? null;
  const file = value.file;
  if (!capability || typeof value.pending !== "boolean" || (value.state !== null && !state) ||
    (state ? typeof value.verifiedAt !== "string" || !Number.isFinite(Date.parse(value.verifiedAt)) : value.verifiedAt !== null) ||
    (file !== null && (!isObject(file) || typeof file.name !== "string" || !["pending", "uploaded", "attached"].some(s => s === file.state)))) {
    throw new Error(reasons.provider_unavailable);
  }
  return { capability, state, verifiedAt: value.verifiedAt as string | null, pending: value.pending, file: file as GoogleSubmissionView["file"] };
}

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-xs font-bold transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";
const primary = button + " border-transparent bg-primary text-primary-text hover:bg-primary/90";

export function GoogleSubmissionPanel({ item }: { item: AcademicItem }) {
  const student = useStudent();
  const endpoint = `/api/academic-items/${encodeURIComponent(item.id)}/submission`;
  const [result, setResult] = useState<GoogleSubmissionView | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const operation = useRef(false);
  const confirm = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const dialogHeading = useId();
  const dialogBody = useId();

  useEffect(() => {
    let active = true;
    void workspaceApi(student.id, endpoint, "GET", undefined, 55000).then(value => {
      if (active) setResult(parseView(value));
    }).catch(() => { if (active) setError(reasons.provider_unavailable); });
    return () => { active = false; };
  }, [student.id, endpoint]);

  async function perform(action: "refresh" | "reconnect" | "upload" | "attach" | "turn_in") {
    if (operation.current) return;
    operation.current = true;
    setBusy({ refresh: "Checking Google Classroom…", reconnect: "Opening Google…",
      upload: "Uploading to Google Drive…", attach: "Attaching to Google Classroom…", turn_in: "Turning in and checking Google Classroom…" }[action]);
    setError(null);
    try {
      if (action === "reconnect") {
        const grant = await workspaceApi(student.id, "/api/connections/google/authorize?purpose=submission", "POST");
        if (!isObject(grant) || typeof grant.authorizationUrl !== "string" ||
          new URL(grant.authorizationUrl).origin !== "https://accounts.google.com") throw new Error("Google authorization could not be started.");
        window.location.assign(grant.authorizationUrl);
        return;
      }
      if (action === "refresh") {
        setResult(parseView(await workspaceApi(student.id, endpoint, "GET", undefined, 55000)));
        return;
      }
      if (action === "upload" && !file) return;
      const response = await fetch(action === "upload" ? endpoint : `${endpoint}?action=${action}`, {
        method: action === "upload" ? "PUT" : "POST",
        credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(115000),
        headers: {
          "X-Kyu-Student": student.id,
          ...(action === "upload" && file ? { "Content-Type": file.type || "application/octet-stream",
            "X-Kyu-Filename": encodeURIComponent(file.name) } : {}),
          ...(action === "turn_in" ? { "X-Kyu-Confirm": "turn-in" } : {}),
        },
        body: action === "upload" ? file : undefined,
      });
      const payload: unknown = await response.json();
      if (!response.ok || !isObject(payload) || payload.ownerId !== student.id || payload.ok !== true) {
        const detail = isObject(payload) && isObject(payload.error) ? payload.error.message : null;
        throw new Error(typeof detail === "string" ? detail : "The change could not be verified. Check Google Classroom status.");
      }
      setResult(parseView(payload.data));
      if (action === "upload") setFile(null);
    } catch (reason) {
      setError(reason instanceof Error && reason.name !== "TimeoutError" && reason.name !== "TypeError"
        ? reason.message : "Google did not confirm the change. Check status before retrying.");
      setResult(null);
      if (action !== "refresh" && action !== "reconnect") {
        try { setResult(parseView(await workspaceApi(student.id, endpoint, "GET", undefined, 55000))); }
        catch { /* Keep the status unknown until the next successful check. */ }
      }
    } finally {
      setBusy(null);
      operation.current = false;
    }
  }

  const liveStatus = result?.state ? stateLabels[result.state] : null;
  const savedStatus = item.googleSubmissionState ? stateLabels[item.googleSubmissionState] : null;
  const canAct = result?.capability === "eligible" && !result.pending;
  const attachment = result?.file;
  const canReconnect = result?.capability === "reconnect_required" || result?.capability === "insufficient_scopes";
  const showCheck = result?.capability !== "read_only";
  return <section aria-labelledby={heading} className="space-y-4 rounded-2xl border border-border bg-surface p-5 text-xs text-textSecondary">
    <div className="space-y-1 border-b border-border pb-3">
      <h2 id={heading} className="text-sm font-bold text-textPrimary">Google Classroom submission</h2>
      <p role="status" className="font-semibold text-textPrimary">
        {liveStatus ?? (savedStatus ? `Last synced · ${savedStatus}` : "Submission status unavailable")}
      </p>
      {result?.verifiedAt && <p>Checked {academicDate(new Date(result.verifiedAt), { dateStyle: "medium", timeStyle: "short" })} · Manila</p>}
    </div>
    {result && reasons[result.capability] && <p>{reasons[result.capability]}</p>}
    {!result && !error && !busy && <p role="status">Checking submission availability…</p>}
    {result?.pending && <p role="status" className="rounded-lg border border-warning-border bg-warning-bg p-3 text-warning">
      Google has not confirmed the last change. Check status or open the assignment in Google Classroom.
    </p>}
    {attachment && <div className="rounded-xl border border-border bg-canvas p-3">
      <p className="break-all font-semibold text-textPrimary">{attachment.name}</p>
      <p className="mt-1">{{ pending: "Upload pending · select the same file to retry",
        uploaded: "Uploaded to Drive", attached: "Attached in Google Classroom" }[attachment.state]}</p>
    </div>}
    {canAct && (!attachment || attachment.state === "pending") && <div className="space-y-2 rounded-xl border border-dashed border-border p-3">
      <label className="block font-semibold text-textPrimary" htmlFor={heading + "-file"}>Choose your work</label>
      <input id={heading + "-file"} type="file" accept=".docx,.pdf" disabled={!!busy}
        aria-describedby={heading + "-limit"}
        className="block w-full min-w-0 max-w-full text-xs file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-2 file:font-semibold file:text-textPrimary"
        onChange={event => {
          const picked = event.currentTarget.files?.[0] ?? null;
          setError(picked && picked.size > GOOGLE_FILE_LIMIT ? "Choose a file 2 MB or smaller." : null);
          setFile(picked && picked.size <= GOOGLE_FILE_LIMIT ? picked : null);
        }} />
      <p id={heading + "-limit"}>One DOCX or PDF up to 2 MB</p>
      <button type="button" className={primary} disabled={!file || !!busy} onClick={() => void perform("upload")}>Upload to Drive</button>
    </div>}
    {busy && <p role="status">{busy}</p>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    <div className="flex flex-wrap gap-2">
      {canAct && attachment?.state === "uploaded" && <button className={primary} type="button" disabled={!!busy} onClick={() => void perform("attach")}>Attach to Classroom</button>}
      {canAct && attachment?.state === "attached" && <button className={primary} type="button" disabled={!!busy} onClick={() => confirm.current?.showModal()}>Turn in</button>}
      {canReconnect && <button className={primary} type="button" disabled={!!busy} onClick={() => void perform("reconnect")}>Reconnect Google Classroom</button>}
      {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className={canAct || canReconnect ? button : primary}>
        Open in Google Classroom <SoftExternalLinkIcon className="h-3.5 w-3.5" />
      </a>}
      {showCheck && <button className={button} type="button" disabled={!!busy || (!result && !error)} onClick={() => void perform("refresh")}>Check status</button>}
    </div>
    <dialog ref={confirm} aria-labelledby={dialogHeading} aria-describedby={dialogBody}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-border bg-surface p-5 text-textPrimary backdrop:bg-black/40">
      <h3 id={dialogHeading} className="text-base font-bold">Turn in to Google Classroom?</h3>
      <p id={dialogBody} className="mt-2 break-words text-sm text-textSecondary">
        Google Classroom will send “{attachment?.name}” for “{item.title}” to your teacher.
        Ownership of attached Drive files transfers to your teacher when you turn in.
      </p>
      <form method="dialog" className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="submit" className={button}>Cancel</button>
        <button type="submit" className={primary} onClick={() => void perform("turn_in")}>Confirm turn in</button>
      </form>
    </dialog>
  </section>;
}
