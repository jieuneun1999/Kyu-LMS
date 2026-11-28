"use client";

import { useEffect, useRef, useState } from "react";
import { useStudent } from "@/components/auth/student-provider";
import { workspaceApi } from "@/features/personal-tasks/client";
import { isObject } from "@/features/personal-tasks/contract";
import { useAcademicStore } from "@/stores/academic-store";
import {
  GOOGLE_CAPABILITIES, GOOGLE_SUBMISSION_STATES, turnInGoogleFile, type GoogleSubmissionView,
} from "@/features/submissions/google-pilot";

type WriteAction = "upload" | "attach" | "turn_in";
type Phase = WriteAction | "refresh" | "reconnect";
const unavailable = "Submission availability could not be verified.";

function parseView(value: unknown): GoogleSubmissionView {
  if (!isObject(value)) throw new Error(unavailable);
  const capability = GOOGLE_CAPABILITIES.find((entry) => entry === value.capability);
  const state = GOOGLE_SUBMISSION_STATES.find((entry) => entry === value.state) ?? null;
  const { file, verifiedAt, pending } = value;
  const fileState = isObject(file) ? (["pending", "uploaded", "attached"] as const).find((entry) => entry === file.state) : undefined;
  if (!capability || typeof pending !== "boolean" || (value.state !== null && !state) ||
    (state ? typeof verifiedAt !== "string" || !Number.isFinite(Date.parse(verifiedAt)) : verifiedAt !== null) ||
    (file !== null && (!isObject(file) || typeof file.name !== "string" || !fileState))) {
    throw new Error(unavailable);
  }
  return {
    capability, state, pending, verifiedAt: typeof verifiedAt === "string" ? verifiedAt : null,
    ...(typeof value.submittedAt === "string" && Number.isFinite(Date.parse(value.submittedAt))
      ? { submittedAt: value.submittedAt } : {}),
    ...(state === "RETURNED" && typeof value.assignedGrade === "number" && Number.isFinite(value.assignedGrade)
      ? { assignedGrade: value.assignedGrade } : {}),
    file: isObject(file) && typeof file.name === "string" && fileState ? { name: file.name, state: fileState } : null,
  };
}

export function useGoogleSubmission(itemId: string | null) {
  const { id: ownerId } = useStudent();
  const endpoint = `/api/academic-items/${encodeURIComponent(itemId ?? "")}/submission`;
  const [result, setResult] = useState<GoogleSubmissionView | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const operation = useRef(false);

  useEffect(() => {
    if (!itemId) return;
    let active = true;
    void workspaceApi(ownerId, endpoint, "GET", undefined, 55000).then((value) => {
      if (active) setResult(parseView(value));
    }).catch(() => { if (active) setError(unavailable); });
    return () => { active = false; };
  }, [ownerId, endpoint, itemId]);

  useEffect(() => {
    if (!itemId || phase || !result?.state || !result.verifiedAt) return;
    const store = useAcademicStore.getState();
    const item = store.items.find(entry => entry.id === itemId);
    if (store.ownerId === ownerId && item &&
      (item.googleSubmissionState !== result.state || (item.lastVerifiedAt?.getTime() ?? 0) < Date.parse(result.verifiedAt))) {
      void store.loadTasks();
    }
  }, [itemId, ownerId, phase, result]);

  async function refresh() {
    setResult(parseView(await workspaceApi(ownerId, endpoint, "GET", undefined, 55000)));
  }

  async function write(action: WriteAction, selectedFile?: File) {
    setPhase(action);
    const response = await fetch(action === "upload" ? endpoint : `${endpoint}?action=${action}`, {
      method: action === "upload" ? "PUT" : "POST",
      credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(115000),
      headers: {
        "X-Kyu-Student": ownerId,
        ...(selectedFile ? { "Content-Type": selectedFile.type || "application/octet-stream",
          "X-Kyu-Filename": encodeURIComponent(selectedFile.name) } : {}),
        ...(action === "turn_in" ? { "X-Kyu-Confirm": "turn-in" } : {}),
      },
      body: selectedFile,
    });
    const payload: unknown = await response.json();
    if (!response.ok || !isObject(payload) || payload.ownerId !== ownerId || payload.ok !== true) {
      const detail = isObject(payload) && isObject(payload.error) ? payload.error.message : null;
      throw new Error(typeof detail === "string" ? detail : "The change could not be verified. Check Google Classroom status.");
    }
    const view = parseView(payload.data);
    setResult(view);
    if (action === "upload" && view.file && view.file.state !== "pending") setFile(null);
    return view;
  }

  async function perform(action: "refresh" | "reconnect" | "submit") {
    if (!itemId || operation.current) return;
    operation.current = true;
    setError(null);
    try {
      if (action === "submit") {
        if (result) await turnInGoogleFile(result, file, write);
      } else if (action === "refresh") {
        setPhase("refresh");
        await refresh();
      } else {
        setPhase("reconnect");
        const grant = await workspaceApi(ownerId, "/api/connections/google/authorize?purpose=submission", "POST");
        if (!isObject(grant) || typeof grant.authorizationUrl !== "string" ||
          new URL(grant.authorizationUrl).origin !== "https://accounts.google.com") throw new Error("Google authorization could not be started.");
        window.location.assign(grant.authorizationUrl);
      }
    } catch (reason) {
      setError(reason instanceof Error && reason.name !== "TimeoutError" && reason.name !== "TypeError"
        ? reason.message : "Google did not confirm the change. Check status before retrying.");
      setResult(null);
      if (action === "submit") {
        try { await refresh(); } catch { /* Keep the status unknown until a successful check. */ }
      }
    } finally {
      setPhase(null);
      operation.current = false;
    }
  }

  return { result, file, setFile, phase, error, perform };
}

export type GoogleSubmissionController = ReturnType<typeof useGoogleSubmission>;
