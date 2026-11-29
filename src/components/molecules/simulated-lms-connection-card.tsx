"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SimulatedLmsIcon } from "@/components/atoms/brand-icons";
import { useStudent, useStudentNow } from "@/components/auth/student-provider";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { SIMULATED_DISCLAIMER, SIMULATED_LABEL } from "@/features/simulated-lms/contract";
import { useAcademicStore } from "@/stores/academic-store";
import { PENDING_JOIN_KEY, SimulatedLmsJoinDialog } from "./simulated-lms-join-dialog";

type Account = { id: string; displayName: string; status: string; syncedAt: string | null; syncState: string; attemptedAt: string | null; error: string | null };
export function simulatedLmsConnectionState(value: unknown) {
  if (!isObject(value) || !Array.isArray(value.accounts) || typeof value.available !== "boolean" || value.mode !== "simulation") throw new Error("Connection status could not be read.");
  const accounts: Account[] = value.accounts.map(row => {
    if (!isObject(row) || !isUuid(row.id) || typeof row.connection_status !== "string") throw new Error("Connection status could not be read.");
    return { id: row.id, displayName: typeof row.display_name === "string" ? row.display_name : "Simulated student", status: row.connection_status,
      syncedAt: typeof row.last_sync_at === "string" ? row.last_sync_at : null, syncState: typeof row.sync_state === "string" ? row.sync_state : "idle",
      attemptedAt: typeof row.last_attempt_at === "string" ? row.last_attempt_at : null, error: typeof row.last_sync_error === "string" ? row.last_sync_error : null };
  });
  return { accounts, available: value.available };
}

const callbackMessages: Record<string, string> = {
  connected: "Simulated Microsoft Teams connected. Your classes are ready.",
  connected_sync_pending: "Simulated Microsoft Teams connected. Your classes are still syncing and will appear within a minute.",
  connected_sync_failed: "Simulated Microsoft Teams connected. Your classes are still syncing and will appear within a minute.",
  authorization_expired: "The connection request expired. Select Connect Simulated Microsoft Teams again. Your Simulated Microsoft Teams account and sign-in are kept.",
  denied: "You cancelled in Simulated Microsoft Teams. Nothing was connected.",
  reconnect_required: "The simulated LMS authorization expired or was incomplete. Try connecting again.",
  wrong_account: "Use the simulated student already linked here. Disconnect before choosing a different student.",
  invalid_input: "The simulated LMS authorization could not be validated. Start the connection again.",
  unavailable: "Simulated Microsoft Teams is unavailable right now. Try again in a moment.",
  sign_in_required: "Sign in to Kyu before connecting the simulated LMS.",
};

/** `returnTo` picks where Simulated Microsoft Teams sends the student back: Settings, or the post-sign-up connect page. */
export function SimulatedLmsConnectionCard({ returnTo = "settings" }: { returnTo?: "settings" | "connect" } = {}) {
  const student = useStudent(), now = useStudentNow();
  const [state, setState] = useState<ReturnType<typeof simulatedLmsConnectionState> | null>(null);
  const [busy, setBusy] = useState<"connect" | "sync" | "disconnect" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [joining, setJoining] = useState<{ code: string } | null>(null);
  const alive = useRef(true), operation = useRef(false);
  const load = useCallback(async () => {
    const result = simulatedLmsConnectionState(await workspaceApi(student.id, "/api/connections/simulated-lms"));
    if (alive.current) setState(result);
  }, [student.id]);
  // Outside the app shell (the post-sign-up connect page) nothing has loaded this student's workspace yet.
  useEffect(() => {
    const store = useAcademicStore.getState();
    if (store.ownerId !== student.id) { store.startSession(student.id); void store.loadTasks(); }
  }, [student.id]);
  useEffect(() => {
    alive.current = true;
    const outcome = new URLSearchParams(window.location.search).get("simulated");
    const fail = (e: unknown) => { if (alive.current) setError(e instanceof Error ? e.message : "Connection unavailable."); };
    void load().then(async () => {
      if (!alive.current || !outcome || !callbackMessages[outcome]) return;
      setOutcome(outcome);
      const url = new URL(window.location.href);
      url.searchParams.delete("simulated");
      window.history.replaceState(null, "", url);
      if (!outcome.startsWith("connected")) return;
      await useAcademicStore.getState().loadTasks();
      let pendingCode: string | null = null;
      try { pendingCode = sessionStorage.getItem(PENDING_JOIN_KEY); sessionStorage.removeItem(PENDING_JOIN_KEY); } catch {}
      if (alive.current && pendingCode) setJoining({ code: pendingCode });
    }).catch(fail);
    const refresh = () => { void load().catch(fail); };
    window.addEventListener("focus", refresh);
    return () => { alive.current = false; window.removeEventListener("focus", refresh); };
  }, [load]);

  const account = state?.accounts.find(a => a.status !== "not_connected");
  const connected = account?.status === "connected";
  const hasNoClasses = useAcademicStore(store =>
    store.ownerId === student.id && (store.taskStatus === "ready" || store.taskStatus === "refreshing") &&
    !store.courses.some(course => course.provider === "simulated_lms" && !course.stale),
  );
  const syncing = account?.status === "connected" && account.syncState === "syncing";
  useEffect(() => {
    if (!syncing) return;
    const timer = window.setInterval(() => { void load().catch(() => {}); }, 5000);
    return () => window.clearInterval(timer);
  }, [syncing, load]);
  const interrupted = account?.syncState === "syncing" && account.attemptedAt && now.getTime() - Date.parse(account.attemptedAt) > 120000;
  const label = busy === "connect" ? "Opening Simulated Microsoft Teams" : busy === "disconnect" ? "Disconnecting" : busy === "sync" ? "Synchronizing"
    : !state ? "Checking connection" : !state.available ? "Unavailable" : !account ? "Not connected" : !connected ? "Reconnect required"
    : interrupted || account.syncState === "failed" ? "Sync delayed — retrying"
    : account.syncState === "syncing" || !account.syncedAt ? "Connected — synchronizing"
    : hasNoClasses ? "Connected — no classes yet" : "Connected — synchronized";

  const statusTone =
    busy !== null ? { pill: "bg-info-bg text-info border-info-border", dot: "bg-info" }
    : !state || !state.available || !account ? { pill: "bg-surface text-textSecondary border-border", dot: "bg-track-off" }
    : !connected || interrupted || account.syncState === "failed" ? { pill: "bg-warning-bg text-warning border-warning-border", dot: "bg-warning" }
    : account.syncState === "syncing" ? { pill: "bg-info-bg text-info border-info-border", dot: "bg-info" }
    : account.syncedAt ? { pill: "bg-success-bg text-success border-success-border", dot: "bg-success" }
    : { pill: "bg-surface text-textSecondary border-border", dot: "bg-track-off" };

  async function perform(action: "connect" | "sync" | "disconnect", screen: "sign_in" | "create_account" = "sign_in") {
    if (operation.current) return;
    operation.current = true; setBusy(action); setError(null); setNotice(null); setOutcome(null);
    try {
      const path = action === "connect" ? `authorize?screen=${screen}&return=${returnTo}` : action;
      const result = await workspaceApi(student.id, "/api/connections/simulated-lms/" + path, "POST", undefined, action === "sync" ? 115000 : 20000);
      if (!alive.current) return;
      if (action === "connect") {
        if (!isObject(result) || typeof result.authorizationUrl !== "string" || new URL(result.authorizationUrl).pathname !== "/oauth/authorize") throw new Error("Authorization could not be started.");
        window.location.assign(result.authorizationUrl);
        return;
      }
      if (!isObject(result) || (action === "sync" && result.status !== "succeeded") || (action === "disconnect" && result.disconnected !== true)) throw new Error("The action was not confirmed. Check the connection status before retrying.");
      await load();
      await useAcademicStore.getState().loadTasks();
      if (!alive.current) return;
      setNotice(action === "disconnect" ? "Simulated LMS disconnected. Saved simulated coursework and personal progress are kept and marked stale."
        : `Synchronized ${String(result.courseCount)} simulated classes and ${String(result.itemCount)} items.`);
      setConfirmDisconnect(false);
    } catch (e) {
      if (alive.current) {
        if (e instanceof TaskApiError && ["UNAUTHENTICATED", "SESSION_CHANGED"].includes(e.code)) useAcademicStore.getState().sessionChanged();
        setError(e instanceof Error ? e.message : "The action could not be confirmed. Reload to check its status.");
        await load().catch(() => {});
        await useAcademicStore.getState().loadTasks();
      }
    } finally { operation.current = false; if (alive.current) setBusy(null); }
  }

  const baseButton =
    "inline-flex w-full items-center justify-center min-h-[44px] sm:min-h-[40px] rounded-xl border px-3 sm:px-3.5 py-2 text-xs transition-colors disabled:opacity-50 disabled:cursor-wait cursor-pointer whitespace-nowrap";
  const primaryButton = `${baseButton} border-primary bg-primary text-primary-text hover:bg-primary-hover font-bold`;
  const secondaryButton = `${baseButton} border-border bg-surface text-textPrimary hover:bg-canvas font-semibold`;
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
  return <section aria-label={`${SIMULATED_LABEL} connection`} aria-busy={busy !== null} className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-5 space-y-4 shadow-2xs">
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="h-10 w-10 shrink-0 rounded-xl bg-white dark:bg-white/95 border border-border/80 p-1.5"><SimulatedLmsIcon className="h-full w-full" /></div>
        <div className="min-w-0"><h3 className="text-sm font-bold text-textPrimary">{SIMULATED_LABEL}</h3><p className="text-xs text-textSecondary">{SIMULATED_DISCLAIMER}</p></div>
      </div>
      <span className={`inline-flex shrink-0 self-start items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusTone.pill}`} role="status">
        <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusTone.dot}`} />
        {label}
      </span>
    </div>
    <div className="border-t border-border/70 pt-3 text-xs text-textSecondary space-y-2.5">
      {account && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="break-words">Simulated student: <span className="font-semibold text-textPrimary">{account.displayName}</span></p>
          {account.syncedAt && (
            <p className="tabular-nums">Last synced: <span className="font-medium text-textPrimary">{new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date(account.syncedAt))}</span> · Manila</p>
          )}
        </div>
      )}
      <p>Simulated Microsoft Teams syncs classes, deadlines, materials, and announcements. File turn-ins appear as “Simulation confirmed”.</p>
      {connected && account.syncedAt && account.syncState !== "syncing" && hasNoClasses && !outcome && (
        <p className="font-medium text-textPrimary">You’re connected. Join your first class using the code from your instructor.</p>
      )}
      {state && !state.available && <p>The simulated LMS is not configured on this Kyu server.</p>}
      {outcome && callbackMessages[outcome] && (
        <p role="status" className="rounded-xl border border-info-border/60 bg-info-bg/50 px-3 py-2 text-textPrimary">
          {outcome === "connected" && hasNoClasses
            ? "You’re connected. Join your first class using the code from your instructor."
            : callbackMessages[outcome]}
          {outcome === "connected" && connected && !hasNoClasses && <> <Link href="/courses" className="font-semibold text-link hover:underline">View courses</Link></>}
        </p>
      )}
      {notice && <p role="status" className="rounded-xl border border-info-border/60 bg-info-bg/50 px-3 py-2 text-textPrimary">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-danger-border/60 bg-danger-bg/60 px-3 py-2 text-danger">{error}</p>}
    </div>
    {!account && choosing ? (
      <div className="space-y-2.5 border-t border-border/70 pt-3">
        <p className="text-xs font-semibold text-textPrimary">Do you already have a Simulated Microsoft Teams account?</p>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button type="button" disabled={!!busy} onClick={() => void perform("connect", "sign_in")} className={primaryButton}>Sign in</button>
          <button type="button" disabled={!!busy} onClick={() => void perform("connect", "create_account")} className={secondaryButton}>Create account</button>
        </div>
        <button type="button" disabled={!!busy} onClick={() => setChoosing(false)} className="min-h-[44px] sm:min-h-0 text-xs font-semibold text-textSecondary hover:text-textPrimary cursor-pointer">Cancel</button>
      </div>
    ) : (
    <div className={connected ? "grid grid-cols-2 gap-2.5 border-t border-border/70 pt-3 sm:grid-cols-3" : account ? "grid grid-cols-2 gap-2.5 border-t border-border/70 pt-3" : "grid grid-cols-1 gap-2.5 border-t border-border/70 pt-3"}>
      {!connected && <button type="button" disabled={!!busy || !state?.available} onClick={() => account ? void perform("connect") : setChoosing(true)} className={primaryButton}>{account ? "Reconnect Simulated Microsoft Teams" : "Connect Simulated Microsoft Teams"}</button>}
      {connected && <button type="button" disabled={!!busy} onClick={() => setJoining({ code: "" })} className={`${primaryButton} col-span-2 sm:col-span-1`}>Join a class</button>}
      {connected && <button type="button" disabled={!!busy} onClick={() => void perform("sync")} className={secondaryButton}>{busy === "sync" ? "Syncing…" : "Sync now"}</button>}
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
    </div>
    )}
    {joining && connected && (
      <SimulatedLmsJoinDialog initialCode={joining.code} returnTo={returnTo} onClose={() => setJoining(null)} onAllow={(code) => {
        try { if (code) sessionStorage.setItem(PENDING_JOIN_KEY, code); } catch {}
        setJoining(null);
        void perform("connect");
      }} />
    )}
  </section>;
}
