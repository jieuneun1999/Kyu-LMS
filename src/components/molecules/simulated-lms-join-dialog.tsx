"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStudent } from "@/components/auth/student-provider";
import { GoogleClassroomLogo, SoftChevronLeftIcon, SoftCloseIcon } from "@/components/atoms";
import { SimulatedLmsIcon } from "@/components/atoms/brand-icons";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import { isObject } from "@/features/personal-tasks/contract";
import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";
import { useAcademicStore } from "@/stores/academic-store";

export const PENDING_JOIN_KEY = "kyu:coursebridge:pending-join";
const inputClass = "w-full min-h-[44px] rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-base sm:text-sm font-semibold tracking-[0.2em] text-ink placeholder:text-faint placeholder:tracking-normal placeholder:font-normal placeholder:normal-case transition-all focus:border-accent-primary focus:outline-hidden focus:ring-2 focus:ring-focus-ring/15";
const secondaryButton = "min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-muted hover:bg-canvas hover:text-ink transition-colors cursor-pointer";
const primaryButton = "min-h-[44px] flex-1 sm:flex-initial rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-text shadow-xs transition-all hover:brightness-110 disabled:opacity-40 disabled:pointer-events-none cursor-pointer";

type Joined = { course: { title: string; code?: string; id?: string }; alreadyEnrolled: boolean; synced: boolean };
export type JoinProvider = "coursebridge" | "google";
export type JoinReturnTo = "settings" | "connect" | "courses";

function hasConnectedAccount(value: unknown, statuses: readonly string[]): boolean {
  if (!isObject(value) || !Array.isArray(value.accounts)) return false;
  return value.accounts.some(row => isObject(row) && typeof row.connection_status === "string" && statuses.includes(row.connection_status));
}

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
    typeof value.alreadyEnrolled !== "boolean" || typeof value.synced !== "boolean") throw new Error(`${SIMULATED_LABEL} did not confirm the class.`);
  return value as Joined;
}

export function SimulatedLmsJoinDialog({ initialCode = "", initialProvider = null, returnTo = "courses", onClose, onAllow }: {
  initialCode?: string;
  initialProvider?: JoinProvider | null;
  returnTo?: JoinReturnTo;
  onClose: () => void;
  onAllow?: (code: string) => void;
}) {
  const student = useStudent();
  const [code, setCode] = useState(initialCode);
  const [provider, setProvider] = useState<JoinProvider | null>(initialProvider);
  const isGoogle = provider === "google";
  const validCode = isGoogle ? /^[A-Za-z0-9]{6,8}$/.test(code.trim()) : /^[A-Za-z2-9]{6}$/.test(code.trim());
  const [pending, setPending] = useState(false);
  const [connecting, setConnecting] = useState<"google" | "sign_in" | "create_account" | null>(null);
  const [error, setError] = useState<{ message: string; permission: boolean } | null>(null);
  const [result, setResult] = useState<Joined | null>(null);
  const [googleConnected, setGoogleConnected] = useState<boolean | null>(null);
  const [simStatus, setSimStatus] = useState<{ connected: boolean; available: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = pending || connecting !== null;
  const close = useCallback(() => { if (!busy) onClose(); }, [busy, onClose]);

  useEffect(() => {
    let active = true;
    void Promise.allSettled([
      workspaceApi(student.id, "/api/connections/google"),
      workspaceApi(student.id, "/api/connections/simulated-lms"),
    ]).then(([googleRes, simRes]) => {
      if (!active) return;
      if (googleRes.status === "fulfilled") {
        setGoogleConnected(hasConnectedAccount(googleRes.value, ["read_only", "connected"]));
      }
      if (simRes.status === "fulfilled") {
        const val = simRes.value;
        setSimStatus({
          connected: hasConnectedAccount(val, ["connected"]),
          available: isObject(val) ? val.available !== false : true,
        });
      }
    });
    return () => { active = false; };
  }, [student.id]);

  useEffect(() => {
    const previous = document.activeElement;
    if (provider) inputRef.current?.focus();
    const keydown = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); close(); } };
    window.addEventListener("keydown", keydown);
    return () => { window.removeEventListener("keydown", keydown); if (previous instanceof HTMLElement) previous.focus(); };
  }, [close, provider]);

  function selectProvider(next: JoinProvider | null) {
    setProvider(next);
    setCode("");
    setError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !provider) return;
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

  async function connectGoogle() {
    if (busy) return;
    setConnecting("google"); setError(null);
    try {
      const value = await workspaceApi(student.id, `/api/connections/google/authorize?mode=read&return=${returnTo}`, "POST");
      if (!isObject(value) || typeof value.authorizationUrl !== "string" ||
        new URL(value.authorizationUrl).origin !== "https://accounts.google.com") throw new Error("Google authorization could not be started.");
      window.location.assign(value.authorizationUrl);
    } catch (failure) {
      setError({ message: failure instanceof Error ? failure.message : "Google authorization could not be started.", permission: false });
      setConnecting(null);
    }
  }

  async function connectCourseBridge(screen: "sign_in" | "create_account" = "sign_in") {
    if (onAllow && screen === "sign_in") {
      onAllow(code.trim().toUpperCase());
      return;
    }
    if (busy) return;
    setConnecting(screen); setError(null);
    try {
      const value = await workspaceApi(student.id, `/api/connections/simulated-lms/authorize?screen=${screen}&return=${returnTo}`, "POST");
      if (!isObject(value) || typeof value.authorizationUrl !== "string" ||
        new URL(value.authorizationUrl).pathname !== "/oauth/authorize") throw new Error(`${SIMULATED_LABEL} authorization could not be started.`);
      const trimmed = code.trim().toUpperCase();
      try {
        if (trimmed) sessionStorage.setItem(PENDING_JOIN_KEY, trimmed);
        else sessionStorage.setItem(PENDING_JOIN_KEY, "__reopen__");
      } catch {}
      window.location.assign(value.authorizationUrl);
    } catch {
      setError({ message: `${SIMULATED_LABEL} authorization could not be started. Try again.`, permission: false });
      setConnecting(null);
    }
  }

  // Portaled so transformed containers cannot trap the fixed overlay.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="cb-join-title"
      className="fixed inset-0 z-[70] flex flex-col items-center overflow-y-auto overscroll-contain p-3 sm:p-4 bg-ink/30 backdrop-blur-xs"
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="my-auto flex w-full max-w-md flex-col overflow-hidden rounded-3xl border border-hairline bg-surface shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-hairline px-4 py-3.5 sm:px-6 sm:py-4 bg-canvas/30">
          <div className="min-w-0">
            <h2 id="cb-join-title" className="text-base font-bold tracking-tight text-ink">Join a class</h2>
            <p className="mt-0.5 text-xs text-muted leading-normal">
              {provider === null
                ? "Select a platform to enter your class code."
                : isGoogle
                ? "Enter the Google Classroom code from your instructor."
                : `Enter the ${SIMULATED_LABEL} class code from your instructor.`}
            </p>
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
        ) : provider === null ? (
          <div className="p-4 sm:p-6 space-y-3 text-xs">
            <button
              type="button"
              onClick={() => selectProvider("google")}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-hairline bg-canvas/50 p-3.5 text-left transition-all hover:border-primary hover:bg-surface focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-white dark:bg-white/95 p-2">
                <GoogleClassroomLogo className="h-full w-full" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-ink">Google Classroom</span>
                  {googleConnected !== null && (
                    <span className={googleConnected ? "rounded-full bg-success-bg px-2 py-0.5 text-[10px] font-semibold text-success" : "rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted border border-hairline"}>
                      {googleConnected ? "Connected" : "Connect required"}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-muted leading-snug">
                  Join a Google Classroom course with your class code.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => selectProvider("coursebridge")}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-hairline bg-canvas/50 p-3.5 text-left transition-all hover:border-primary hover:bg-surface focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-white dark:bg-white/95 p-1.5">
                <SimulatedLmsIcon className="h-full w-full" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-ink">{SIMULATED_LABEL}</span>
                  {simStatus !== null && (
                    <span className={simStatus.connected ? "rounded-full bg-success-bg px-2 py-0.5 text-[10px] font-semibold text-success" : "rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted border border-hairline"}>
                      {simStatus.connected ? "Connected" : !simStatus.available ? "Unavailable" : "Connect required"}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-muted leading-snug">
                  Simulated Teams-style practice LMS. Not real Microsoft Teams.
                </p>
              </div>
            </button>

            <div className="flex items-center justify-end pt-2 border-t border-hairline">
              <button type="button" onClick={close} className={secondaryButton}>Cancel</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} aria-busy={busy} className="p-4 sm:p-6 text-xs">
            <fieldset disabled={busy} className="space-y-4">
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-hairline bg-canvas/50 px-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-white dark:bg-white/95 p-1.5">
                    {isGoogle ? <GoogleClassroomLogo className="h-full w-full" /> : <SimulatedLmsIcon className="h-full w-full" />}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">{isGoogle ? "Google Classroom" : SIMULATED_LABEL}</p>
                    {!isGoogle && <p className="text-[10px] text-muted">Simulated practice environment · Not Microsoft Teams</p>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => selectProvider(null)}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-link hover:bg-surface transition-colors cursor-pointer"
                >
                  <SoftChevronLeftIcon className="h-3.5 w-3.5" />
                  <span>Change</span>
                </button>
              </div>

              {isGoogle && googleConnected === false && (
                <div className="space-y-2.5 rounded-xl border border-info-border/60 bg-info-bg/50 p-3 text-textPrimary">
                  <p className="leading-relaxed">
                    Google Classroom isn&apos;t connected yet. Connect your Google account first, or enter a class code below to connect and join.
                  </p>
                  <button
                    type="button"
                    onClick={() => void connectGoogle()}
                    className="min-h-[40px] rounded-xl border border-primary bg-primary px-3.5 py-2 text-xs font-bold text-primary-text hover:bg-primary-hover transition-colors cursor-pointer"
                  >
                    {connecting === "google" ? "Opening Google…" : "Connect Google Classroom"}
                  </button>
                </div>
              )}

              {!isGoogle && simStatus && !simStatus.connected && (
                <div className="space-y-2.5 rounded-xl border border-info-border/60 bg-info-bg/50 p-3 text-textPrimary">
                  <p className="leading-relaxed">
                    {simStatus.available
                      ? `Connect your ${SIMULATED_LABEL} account first to join a simulated class.`
                      : `${SIMULATED_LABEL} is not configured on this Kyu server.`}
                  </p>
                  {simStatus.available && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void connectCourseBridge("sign_in")}
                        className="min-h-[40px] flex-1 rounded-xl border border-primary bg-primary px-3 py-2 text-xs font-bold text-primary-text hover:bg-primary-hover transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {connecting === "sign_in" ? "Opening…" : "Sign in"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void connectCourseBridge("create_account")}
                        className="min-h-[40px] flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-textPrimary hover:bg-canvas transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {connecting === "create_account" ? "Opening…" : "Create account"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="cb-join-code" className="block font-semibold text-ink text-xs">Class code</label>
                <input ref={inputRef} id="cb-join-code" type="text" required inputMode="text" autoComplete="off" autoCapitalize={isGoogle ? "none" : "characters"}
                  spellCheck={false} maxLength={isGoogle ? 8 : 6} pattern={isGoogle ? "[A-Za-z0-9]{6,8}" : "[A-Za-z2-9]{6}"}
                  placeholder={isGoogle ? "6–8 character class code" : "6-character class code"}
                  value={code} onChange={event => setCode(isGoogle ? event.target.value : event.target.value.toUpperCase())}
                  aria-invalid={!!error && !error.permission} aria-describedby={error ? "cb-join-error" : undefined} className={isGoogle ? inputClass : `${inputClass} uppercase`} />
              </div>
              {error && (
                <div id="cb-join-error" role="alert" className="space-y-2 rounded-xl border border-warning-border bg-warning-bg p-3 text-warning">
                  <p>{error.message}</p>
                  {error.permission && (
                    <button type="button" onClick={() => void connectCourseBridge("sign_in")}
                      className="min-h-[44px] rounded-xl border border-hairline bg-surface px-3 py-2 font-semibold text-link hover:bg-canvas cursor-pointer">
                      Allow class joining in {SIMULATED_LABEL}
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
                <button type="submit" disabled={busy || !validCode || (!isGoogle && simStatus?.connected === false)} className={primaryButton}>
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
