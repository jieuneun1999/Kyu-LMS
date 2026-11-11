"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
export function AcademicDataBoundary({userId,children}:{userId:string;children:React.ReactNode}) {
  const ownerId=useAcademicStore(s=>s.ownerId);
  const status=useAcademicStore(s=>s.taskStatus);
  useEffect(()=> {
    const store=useAcademicStore.getState();
    const ui=useUIStore.getState();
    ui.setSearchOpen(false);ui.setTaskSheetOpen(false);ui.openAIWithContext(null);ui.setAIDrawerOpen(false);ui.setActiveItemId(null);
    store.startSession(userId);
    try {localStorage.setItem("kyu-workspace-owner",userId);} catch {}
    void store.loadTasks();
    const refresh=()=>{if(!useAcademicStore.getState().pendingIds.length) void useAcademicStore.getState().loadTasks();};
    const onStorage=(event:StorageEvent)=>{if(event.key==="kyu-workspace-owner" && event.newValue!==userId)useAcademicStore.getState().sessionChanged();else if(event.key==="kyu-task-refresh") refresh();};
    window.addEventListener("focus",refresh);
    window.addEventListener("storage",onStorage);
    return ()=>{window.removeEventListener("focus",refresh);window.removeEventListener("storage",onStorage);if(useAcademicStore.getState().ownerId===userId) useAcademicStore.getState().resetSession();};
  },[userId]);
  if(status==="signed-out") return <div className="min-h-screen bg-canvas p-8 text-ink"><p>Your account changed or session expired.</p><Link href="/sign-in" className="text-link underline">Sign in again</Link></div>;
  if(ownerId!==userId || status==="idle" || status==="loading") return <div className="min-h-screen bg-canvas p-8 text-muted" role="status">Loading your workspace…</div>;
  return <>{children}</>;
}

export function TaskStatusBanner() {
  const error=useAcademicStore(s=>s.taskError);
  const pending=useAcademicStore(s=>s.pendingIds.length>0);
  const sampleMode=useAcademicStore(s=>s.sampleMode);
  const providerReady=useAcademicStore(s=>s.providerReady);
  return <div className="px-6 pt-3 md:px-10 text-xs text-muted">
    <div className="flex flex-wrap items-center justify-between gap-2"><p>{sampleMode ? "Sample mode is on. Items labeled Sample or Demo are simulated." : "Live workspace · saved personal tasks and synchronized coursework."}</p><button type="button" disabled={pending} aria-pressed={sampleMode} className="min-h-9 text-link underline disabled:opacity-50" onClick={()=>useAcademicStore.getState().setSampleMode(!sampleMode)}>{sampleMode?"Hide samples":"Explore labeled samples"}</button></div>
    {!providerReady && <p>Google course sync setup is pending. Your personal tasks remain available. <Link href="/settings?tab=account-connections" className="text-link underline">View connection</Link></p>}
    {error && <div role="alert" className="mt-2 rounded-xl border border-border bg-surface p-3 text-ink">{error} <button type="button" disabled={pending} className="font-semibold text-link underline disabled:opacity-50" onClick={()=>void useAcademicStore.getState().loadTasks()}>Reload tasks</button> · <Link href="/sign-in" className="text-link underline">Sign in</Link></div>}
  </div>;
}
