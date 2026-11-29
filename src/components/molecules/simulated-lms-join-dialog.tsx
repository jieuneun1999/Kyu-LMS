"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStudent } from "@/components/auth/student-provider";
import { SoftCloseIcon } from "@/components/atoms";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import { isObject } from "@/features/personal-tasks/contract";
import { useAcademicStore } from "@/stores/academic-store";

export const PENDING_JOIN_KEY = "kyu:coursebridge:pending-join";
const inputClass = "w-full min-h-[44px] rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-base sm:text-sm font-semibold tracking-[0.2em] text-ink placeholder:text-faint placeholder:tracking-normal placeholder:font-normal placeholder:normal-case transition-all focus:border-accent-primary focus:outline-hidden focus:ring-2 focus:ring-focus-ring/15";
const secondaryButton = "min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-muted hover:bg-canvas hover:text-ink transition-colors cursor-pointer";
const primaryButton = "min-h-[44px] flex-1 sm:flex-initial rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-text shadow-xs transition-all hover:brightness-110 disabled:opacity-40 disabled:pointer-events-none cursor-pointer";

type Joined = { course: { title: string; code?: string; id?: string }; alreadyEnrolled: boolean; synced: boolean };
type Provider = "coursebridge" | "google";

function joinedGoogle(value: unknown): Joined {
  if (!isObject(value) || value.status !== "enrolled" || !isObject(value.course) ||
    typeof value.course.title !== "string" || typeof value.synced !== "boolean" ||
    typeof value.alreadyEnrolled !== "boolean") throw new Error("Google Classroom did not confirm the class.");
  return {
    alreadyEnrolled: value.alreadyEnrolled,
    synced: value.synced,
    course: { title: value.course.title, id: typeof value.course.id === "string" ? value.course.id : undefined },
  };
}

function joined(value: unknown): Joined {
  if (!isObject(value) || !isObject(value.course) || typeof value.course.title !== "string" || typeof value.course.code !== "string" ||
    typeof value.alreadyEnrolled !== "boolean" || typeof value.synced !== "boolean") throw new Error("Simulated Microsoft Teams did not confirm the class.");
  return value as Joined;
}

export function SimulatedLmsJoinDialog({ initialCode = "", initialProvider = "coursebridge", returnTo = "settings", onClose, onAllow }: {
  initialCode?: string;
  initialProvider?: Provider;
  returnTo?: "settings" | "connect";
  onClose: () => void;
  onAllow?: (code: string) => void;
}) {
  const student = useStudent();
  const [code, setCode] = useState(initialCode);
  const [provider, setProvider] = useState<Provider>(initialProvider);
  const isGoogle = provider === "google";
  const validCode = isGoogle ? /^[A-Za-z0-9]{6,8}$/.test(code.trim()) : /^[A-Za-z2-9]{6}$/.test(code.trim());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; permission: boolean } | null>(null);
  const [result, setResult] = useState<Joined | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const close = useCallback(() => { if (!pending) onClose(); }, [pending, onClose]);

  useEffect(() => {
    const previous = document.activeElement;
    inputRef.current?.focus();
    const keydown = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); close(); } };
    window.addEventListener("keydown", keydown);
    return () => { window.removeEventListener("keydown", keydown); if (previous instanceof HTMLElement) previous.focus(); };
  }, [close]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setError(null);
    try {
      if (isGoogle) {
        const value = await workspaceApi(student.id, "/api/connections/google/enroll", "POST", { joinCode: code.trim(), returnTo }, 75_000);
        if (isObject(value) && value.status === "consent") {
          if (typeof value.authorizationUrl !== "string" ||
            new URL(value.authorizationUrl).origin !== "https://accounts.google.com") throw new Error("Google authorization could not be started.");
          window.location.assign(value.authorizationUrl);
          return;
        }
        setResult(joinedGoogle(value));
      } else {
        const value = await workspaceApi(student.id, "/api/connections/simulated-lms/enroll", "POST", { joinCode: code.trim().toUpperCase() }, 45_000);
        setResult(joined(value));
      }
      await useAcademicStore.getState().loadTasks();
    } catch (failure) {
      const permission = !isGoogle && failure instanceof TaskApiError && ["PERMISSION_REQUIRED", "RECONNECT_REQUIRED"].includes(failure.code);
      setError({ message: failure instanceof Error ? failure.message : "The class could not be joined. Try again.", permission });
    } finally {
      setPending(false);
    }
  }

  async function allowCourseBridge() {
    if (onAllow) {
      onAllow(code.trim().toUpperCase());
      return;
    }
    setPending(true);
    try {
      const value = await workspaceApi(student.id, `/api/connections/simulated-lms/authorize?screen=sign_in&return=${returnTo}`, "POST");
      if (!isObject(value) || typeof value.authorizationUrl !== "string" ||
        new URL(value.authorizationUrl).pathname !== "/oauth/authorize") throw new Error("Simulated Microsoft Teams authorization could not be started.");
      try { sessionStorage.setItem(PENDING_JOIN_KEY, code.trim().toUpperCase()); } catch {}
      window.location.assign(value.authorizationUrl);
    } catch {
      setError({ message: "Simulated Microsoft Teams authorization could not be started. Try again.", permission: true });
    } finally {
      setPending(false);
    }
  }

  // Portaled so a transformed settings panel cannot trap the fixed overlay.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="cb-join-title"
      className="fixed inset-0 z-[70] flex flex-col items-center overflow-y-auto overscroll-contain p-3 sm:p-4 bg-ink/30 backdrop-blur-xs"
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="my-auto flex w-full max-w-md flex-col overflow-hidden rounded-3xl border border-hairline bg-surface shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-hairline px-4 py-3.5 sm:px-6 sm:py-4 bg-canvas/30">
          <div className="min-w-0">
            <h2 id="cb-join-title" className="text-base font-bold tracking-tight text-ink">Join a class</h2>
            <p className="mt-0.5 text-xs text-muted leading-normal">Enter the class code from your instructor.</p>
          </div>
          <button type="button" onClick={close} aria-label="Close dialog"
            className="flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 shrink-0 items-center justify-center rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-focus-ring cursor-pointer">
            <SoftCloseIcon className="h-4 w-4" />
          </button>
        </div>

        {result ? (
          <div className="space-y-4 p-4 sm:p-6 text-xs">
            <div role="status" className="rounded-xl bg-success-bg p-3.5">
              <h3 className="text-sm font-bold text-success">{result.alreadyEnrolled ? "Already in this class" : "Class joined"}</h3>
              <p className="mt-0.5 text-success">
                {result.course.title}{result.course.code ? ` · ${result.course.code}` : ""}. {result.synced ? "It is in your courses now." : "We’re syncing your coursework."}
              </p>
            </div>
            <div className="flex flex-wrap-reverse items-center justify-end gap-2.5 pt-3 border-t border-hairline">
              <button type="button" onClick={onClose} className={secondaryButton}>Done</button>
              <Link href={result.course.id ? `/courses/${result.course.id}` : "/courses"} onClick={onClose} className={`${primaryButton} inline-flex items-center justify-center`}>{result.course.id ? "View class" : "View courses"}</Link>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} aria-busy={pending} className="p-4 sm:p-6 text-xs">
            <fieldset disabled={pending} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="join-provider" className="block font-semibold text-ink">Provider</label>
                <select id="join-provider" value={provider}
                  onChange={event => {
                    setProvider(event.target.value === "google" ? "google" : "coursebridge");
                    setCode("");
                    setError(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-hairline bg-surface px-3 text-base sm:text-sm text-ink">
                  <option value="coursebridge">Simulated Microsoft Teams</option>
                  <option value="google">Google Classroom</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cb-join-code" className="block font-semibold text-ink text-xs">Class code</label>
                <input ref={inputRef} id="cb-join-code" type="text" required inputMode="text" autoComplete="off" autoCapitalize={isGoogle ? "none" : "characters"}
                  spellCheck={false} maxLength={isGoogle ? 8 : 6} pattern={isGoogle ? "[A-Za-z0-9]{6,8}" : "[A-Za-z2-9]{6}"}
                  value={code} onChange={event => setCode(isGoogle ? event.target.value : event.target.value.toUpperCase())}
                  aria-invalid={!!error && !error.permission} aria-describedby={error ? "cb-join-error" : undefined} className={isGoogle ? inputClass : `${inputClass} uppercase`} />
              </div>
              {error && (
                <div id="cb-join-error" role="alert" className="space-y-2 rounded-xl border border-warning-border bg-warning-bg p-3 text-warning">
                  <p>{error.message}</p>
                  {error.permission && (
                    <button type="button" onClick={() => void allowCourseBridge()}
                      className="min-h-[44px] rounded-xl border border-hairline bg-surface px-3 py-2 font-semibold text-link hover:bg-canvas cursor-pointer">
                      Allow class joining in Simulated Microsoft Teams
                    </button>
                  )}
                </div>
              )}
              {isGoogle && (
                <p className="text-muted">
                  Joined directly in Classroom? Kyu syncs the class through your Google connection.{" "}
                  <a href="https://classroom.google.com/" target="_blank" rel="noreferrer" className="font-semibold text-link underline">Open Google Classroom</a>
                </p>
              )}
              <div className="flex flex-wrap-reverse sm:flex-row items-center justify-end gap-2.5 sm:gap-3 pt-3 border-t border-hairline">
                <button type="button" onClick={close} className={secondaryButton}>Cancel</button>
                <button type="submit" disabled={pending || !validCode} className={primaryButton}>
                  {pending ? "Joining…" : "Join class"}
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
