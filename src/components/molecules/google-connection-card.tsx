"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SimulatedLmsJoinDialog } from "./simulated-lms-join-dialog";
import { GoogleClassroomLogo } from "@/components/atoms";
import { useStudent, useStudentNow } from "@/components/auth/student-provider";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { classroomUpgradeMode } from "@/features/updates/announcements";
import { useAcademicStore } from "@/stores/academic-store";

type Account = { id: string; displayName: string; status: string; syncedAt: string | null; syncState: string; attemptedAt: string | null };
export function googleConnectionState(value: unknown) {
  if (!isObject(value) || !Array.isArray(value.accounts) || value.canSubmit !== false || typeof value.syncAvailable !== "boolean") throw new Error("Connection status could not be read.");
  const accounts: Account[] = value.accounts.map(row => {
    if (!isObject(row) || !isUuid(row.id) || typeof row.connection_status !== "string" || (row.last_sync_at !== null && (typeof row.last_sync_at !== "string" || !Number.isFinite(Date.parse(row.last_sync_at))))) throw new Error("Connection status could not be read.");
    return { id: row.id, displayName: typeof row.display_name === "string" ? row.display_name : "Google account", status: row.connection_status,
      syncedAt: row.last_sync_at, syncState: typeof row.sync_state === "string" ? row.sync_state : "idle", attemptedAt: typeof row.last_attempt_at === "string" ? row.last_attempt_at : null };
  });
  const capabilities = isObject(value.capabilities) ? value.capabilities : undefined;
  const missingOptionalScopes = Array.isArray(value.missingOptionalScopes)
    ? value.missingOptionalScopes.filter((scope): scope is string => typeof scope === "string")
    : [];
  const pdfAccessRequired = value.pdfAccessRequired === true ||
    (capabilities !== undefined && (capabilities.materials === false || capabilities.driveRead === false));
  return { accounts, syncAvailable: value.syncAvailable, pdfAccessRequired, missingOptionalScopes };
}

const callbackMessages: Record<string, string> = {
  connected: "Google Classroom connected with read-only access. Use Sync now to retrieve your coursework.",
  class_joined_syncing: "You’ve joined the class. We’re syncing your coursework.",
  class_join_fallback: "Kyu could not join this class. Open Google Classroom to enter your class code.",
  class_join_unconfirmed: "Classroom did not confirm enrollment. Check your classes in Google Classroom before trying again.",
  submission_connected: "Google permissions updated. Reopen the assignment to check submission availability.",
  reconnect_required: "Google consent was canceled, expired, or required permissions were not granted. Try connecting again.",
  wrong_account: "Use the Google account already linked here. Disconnect before choosing a different account.",
  invalid_input: "Google authorization could not be validated. Start the connection again.",
  unavailable: "Google connection is temporarily unavailable. Try again.",
  sign_in_required: "Sign in to Kyu before connecting Google Classroom.",
};

/** `returnTo` picks where Google sends the student back: Settings, or the post-sign-up connect page. */
export function GoogleConnectionCard({ returnTo = "settings" }: { returnTo?: "settings" | "connect" } = {}) {
  const student = useStudent(), now = useStudentNow();
  const [state, setState] = useState<ReturnType<typeof googleConnectionState> | null>(null);
  const [busy, setBusy] = useState<"connect" | "sync" | "disconnect" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [joining, setJoining] = useState(false);
  const [optIn, setOptIn] = useState<boolean | null>(null);
  const [savingOptIn, setSavingOptIn] = useState(false);
  const alive = useRef(true), operation = useRef(false);
  const load = useCallback(async () => {
    const result = googleConnectionState(await workspaceApi(student.id, "/api/connections/google"));
    if (alive.current) setState(result);
  }, [student.id]);
  useEffect(() => {
    alive.current = true;
    const outcome = new URLSearchParams(window.location.search).get("google");
    const refresh = () => { void load().catch(error => { if (alive.current) setError(error instanceof Error ? error.message : "Connection unavailable."); }); };
    void load().then(() => { if (alive.current && outcome && callbackMessages[outcome]) setNotice(callbackMessages[outcome]); }).catch(error => { if (alive.current) setError(error instanceof Error ? error.message : "Connection unavailable."); });
    window.addEventListener("focus", refresh);
    return () => { alive.current = false; window.removeEventListener("focus", refresh); };
  }, [load]);
  const account = state?.accounts.find(a => a.status === "read_only" || a.status === "connected")
    ?? state?.accounts.find(a => a.status !== "not_connected");
  const connected = account?.status === "read_only" || account?.status === "connected";
  useEffect(() => {
    if (!connected) return;
    let active = true;
    void workspaceApi(student.id, "/api/connections/google/enrollment-opt-in").then(result => {
      if (active && isObject(result) && result.available === true && typeof result.enabled === "boolean") setOptIn(result.enabled);
    }).catch(() => {});
    return () => { active = false; };
  }, [connected, student.id, account?.syncedAt]);

  async function toggleOptIn() {
    if (savingOptIn || optIn === null) return;
    setSavingOptIn(true);
    setError(null);
    try {
      const result = await workspaceApi(student.id, "/api/connections/google/enrollment-opt-in", "POST", { enabled: !optIn });
      if (!isObject(result) || typeof result.enabled !== "boolean") throw new Error("The class join preference could not be saved.");
      if (alive.current) setOptIn(result.enabled);
    } catch (error) {
      if (alive.current) setError(error instanceof Error ? error.message : "The class join preference could not be saved.");
    } finally {
      if (alive.current) setSavingOptIn(false);
    }
  }

  const interrupted = account?.syncState === "syncing" && account.attemptedAt && now.getTime() - Date.parse(account.attemptedAt) > 120000;
  const label = busy === "connect" ? "Awaiting Google authorization" : busy === "disconnect" ? "Disconnecting" : busy === "sync" ? "Synchronizing"
    : !state ? "Checking connection" : !account ? "Not connected" : !connected ? "Reconnect required"
    : interrupted ? "Sync interrupted — retry" : account.syncState === "syncing" ? "Sync running — check again"
    : ["failed", "partial"].includes(account.syncState) ? "Sync incomplete — data may be stale"
    : account.syncedAt ? "Connected — synchronized" : "Connected — not yet synchronized";

  const statusTone =
    busy !== null ? { pill: "bg-info-bg text-info border-info-border", dot: "bg-info" }
    : !state || !account ? { pill: "bg-surface text-textSecondary border-border", dot: "bg-track-off" }
    : !connected || interrupted || ["failed", "partial"].includes(account.syncState) ? { pill: "bg-warning-bg text-warning border-warning-border", dot: "bg-warning" }
    : account.syncState === "syncing" ? { pill: "bg-info-bg text-info border-info-border", dot: "bg-info" }
    : account.syncedAt ? { pill: "bg-success-bg text-success border-success-border", dot: "bg-success" }
    : { pill: "bg-surface text-textSecondary border-border", dot: "bg-track-off" };

  async function perform(action: "connect" | "sync" | "disconnect", mode: "read" | "drive" | "optional" = "read") {
    if (operation.current) return;
    operation.current = true; setBusy(action); setError(null); setNotice(null);
    try {
      const route = action === "connect" ? `authorize?mode=${mode}&return=${returnTo}` : action;
      const result = await workspaceApi(student.id, "/api/connections/google/" + route, "POST", undefined, action === "sync" ? 115000 : 20000);
      if (!alive.current) return;
      if (action === "connect") {
        if (!isObject(result) || typeof result.authorizationUrl !== "string" || new URL(result.authorizationUrl).origin !== "https://accounts.google.com") throw new Error("Google authorization could not be started.");
        window.location.assign(result.authorizationUrl);
        return;
      }
      if (!isObject(result) || (action === "sync" && ((result.status !== "succeeded" && result.status !== "partial") || result.canSubmit !== false)) || (action === "disconnect" && result.disconnected !== true)) throw new Error("The action was not confirmed. Check the connection status before retrying.");
      await load();
      await useAcademicStore.getState().loadTasks();
      if (!alive.current) return;
      setNotice(action === "disconnect" ? "Google Classroom disconnected. Saved coursework and personal progress are retained as stale data."
        : isObject(result) && result.status === "partial" ? "Some Google data could not be refreshed. Saved records are retained; try syncing again."
        : "Your Google courses and coursework were retrieved and saved.");
      setConfirmDisconnect(false);
    } catch (error) {
      if (alive.current) {
        if (error instanceof TaskApiError && ["UNAUTHENTICATED", "SESSION_CHANGED"].includes(error.code)) useAcademicStore.getState().sessionChanged();
        setError(error instanceof Error ? error.message : "The action could not be confirmed. Reload to check its status.");
        await load().catch(() => {});
        await useAcademicStore.getState().loadTasks();
      }
    } finally { operation.current = false; if (alive.current) setBusy(null); }
  }
  const baseButton =
    "inline-flex w-full items-center justify-center min-h-[44px] sm:min-h-[40px] rounded-xl border px-3 sm:px-3.5 py-2 text-xs transition-colors disabled:opacity-50 disabled:cursor-wait cursor-pointer whitespace-nowrap";
  const primaryButton = `${baseButton} border-primary bg-primary text-primary-text hover:bg-primary-hover font-bold`;
  const secondaryButton = `${baseButton} border-border bg-surface text-textPrimary hover:bg-hover font-semibold`;
  const destructiveButton = `${baseButton} border-danger-border bg-danger-bg/65 text-danger hover:bg-danger-bg font-semibold`;
  const confirmDestructiveButton = `${baseButton} border-danger bg-danger text-white dark:border-[#C62828] dark:bg-[#C62828] dark:text-white hover:opacity-90 font-bold`;
  const disconnectBtnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!confirmDisconnect) return;
    const onPointerDown = (e: MouseEvent) => {
      if (disconnectBtnRef.current && !disconnectBtnRef.current.contains(e.target as Node)) {
        setConfirmDisconnect(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmDisconnect(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [confirmDisconnect]);
  const upgrade = connected && state ? classroomUpgradeMode(state) : null;
  const hasTwoPrimaryRowActions = Boolean(account) && !upgrade;
  const actionGridClass =
    upgrade
      ? "grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-t border-border/70 pt-3"
      : hasTwoPrimaryRowActions
      ? "grid grid-cols-2 gap-2.5 border-t border-border/70 pt-3"
      : "grid grid-cols-1 gap-2.5 border-t border-border/70 pt-3";
  return <section aria-label="Google Classroom connection" aria-busy={busy !== null} className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-5 space-y-4 shadow-2xs">
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="h-10 w-10 shrink-0 rounded-xl bg-white dark:bg-white/95 border border-border/80 p-2"><GoogleClassroomLogo className="h-full w-full" /></div>
        <div className="min-w-0"><h3 className="text-sm font-bold text-textPrimary">Google Classroom</h3><p className="text-xs text-textSecondary">Enrolled classes and coursework</p></div>
      </div>
      <span className={`inline-flex shrink-0 self-start items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusTone.pill}`} role="status">
        <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusTone.dot}`} />
        {label}
      </span>
    </div>
    <div className="border-t border-border/70 pt-3 text-xs text-textSecondary space-y-2.5">
      {((account && account.displayName !== "Google account") || account?.syncedAt) && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          {account && account.displayName !== "Google account" && (
            <p className="break-words">Google account: <span className="font-semibold text-textPrimary">{account.displayName}</span></p>
          )}
          {account?.syncedAt && (
            <p className="tabular-nums">Last synced: <span className="font-medium text-textPrimary">{new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date(account.syncedAt))}</span> · Manila</p>
          )}
        </div>
      )}
      <p>Syncs courses, deadlines, and submission status. Each assignment shows where you can submit work.</p>
      {state && !state.syncAvailable && <p>Course sync setup is pending. You can connect your account now; personal tasks stay available.</p>}
      {notice && <p role="status" className="rounded-xl border border-info-border/60 bg-info-bg/50 px-3 py-2 text-textPrimary">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-danger-border/60 bg-danger-bg/60 px-3 py-2 text-danger">{error}</p>}
    </div>
    <div className={actionGridClass}>
      {!connected && <button type="button" disabled={!!busy || !state} onClick={() => void perform("connect")} className={primaryButton}>{account ? "Reconnect Google" : "Connect Google Classroom"}</button>}
      {connected && <button type="button" disabled={!!busy || !state?.syncAvailable} onClick={() => void perform("sync")} className={primaryButton}>{busy === "sync" ? "Syncing…" : "Sync now"}</button>}
      {upgrade && (
        <button type="button" disabled={!!busy} onClick={() => void perform("connect", upgrade)} className={secondaryButton}>
          {upgrade === "drive" ? "Allow PDF access" : "Allow more class content"}
        </button>
      )}
      {account && (
        <button
          ref={disconnectBtnRef}
          type="button"
          disabled={!!busy}
          onClick={() => {
            if (confirmDisconnect) void perform("disconnect");
            else setConfirmDisconnect(true);
          }}
          className={confirmDisconnect ? confirmDestructiveButton : destructiveButton}
        >
          {busy === "disconnect" ? "Disconnecting…" : confirmDisconnect ? "Are you sure?" : "Disconnect"}
        </button>
      )}
      <button type="button" disabled={!!busy || !state} onClick={() => setJoining(true)} className={secondaryButton}>Join a class</button>
    </div>
    {connected && optIn !== null && (
      <label className="flex min-h-[44px] items-center gap-2 border-t border-border/70 pt-3 text-xs text-textSecondary">
        <input type="checkbox" checked={optIn} disabled={savingOptIn} onChange={() => void toggleOptIn()} />
        Let students join your Google Classroom classes in Kyu with a class code
      </label>
    )}
    {joining && <SimulatedLmsJoinDialog initialProvider="google" returnTo={returnTo} onClose={() => setJoining(false)} />}
  </section>;
}
