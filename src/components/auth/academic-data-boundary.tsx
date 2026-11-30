"use client";
import Link from "next/link";
import { KyuMascot } from "@/components/mascot/kyu-mascot";
import { useEffect } from "react";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import { createClient } from "@/lib/supabase/client";
import { coalesce } from "@/lib/coalesce";
export function AcademicDataBoundary({userId,children}:{userId:string;children:React.ReactNode}) {
  const ownerId=useAcademicStore(s=>s.ownerId);
  const status=useAcademicStore(s=>s.taskStatus);
  useEffect(()=> {
    const store=useAcademicStore.getState();
    const ui=useUIStore.getState();
    ui.setSearchOpen(false);ui.setTaskSheetOpen(false);ui.openAIWithContext(null);ui.setAIDrawerOpen(false);ui.setActiveItemId(null);
    store.startSession(userId);
    try {localStorage.setItem("kyu-workspace-owner",userId);} catch {}
    let disposed=false;
    // One request at a time: on a slow server, overlapping refreshes add load and keep replacing each other.
    const load=coalesce(async()=>{if(!disposed) await useAcademicStore.getState().loadTasks();});
    load();
    const refresh=()=>{if(!useAcademicStore.getState().pendingIds.length) load();};
    const onStorage=(event:StorageEvent)=>{if(event.key==="kyu-workspace-owner" && event.newValue!==userId)useAcademicStore.getState().sessionChanged();else if(event.key==="kyu-task-refresh") refresh();};
    window.addEventListener("focus",refresh);
    window.addEventListener("storage",onStorage);
    // Fallback: a visible tab re-reads its data every 60 s even if the live channel is unavailable.
    const poll=window.setInterval(()=>{if(document.visibilityState==="visible") refresh();},60_000);
    // Watching tier: while the tab is visible, keep this student's accounts on the fast sync cadence.
    const beat=()=>{if(document.visibilityState==="visible") void fetch("/api/sync/heartbeat",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"X-Kyu-Student":userId}}).catch(()=>{});};
    beat();
    const heartbeat=window.setInterval(beat,60_000);
    // Live: the server broadcasts on this student's private topic after each sync; refresh once per burst.
    const supabase=createClient();
    let pending:number|undefined,channel:ReturnType<typeof supabase.channel>|undefined;
    void supabase.realtime.setAuth().then(()=>{
      if(disposed) return;
      channel=supabase.channel("kyu-workspace:"+userId,{config:{private:true}})
        .on("broadcast",{event:"changed"},()=>{window.clearTimeout(pending);pending=window.setTimeout(refresh,500);});
      channel.subscribe();
    }).catch(()=>{});
    return ()=>{disposed=true;window.clearTimeout(pending);if(channel) void supabase.removeChannel(channel);window.clearInterval(heartbeat);window.clearInterval(poll);window.removeEventListener("focus",refresh);window.removeEventListener("storage",onStorage);if(useAcademicStore.getState().ownerId===userId) useAcademicStore.getState().resetSession();};
  },[userId]);
  if(status==="signed-out") return <div className="min-h-screen bg-canvas p-8 text-ink"><p>Your account changed or session expired.</p><Link href="/sign-in" className="text-link underline">Sign in again</Link></div>;
  if(ownerId!==userId || status==="idle" || status==="loading") return <WorkspaceSkeleton />;
  return <>{children}</>;
}

const bone="kyu-skeleton rounded-2xl";

// Mirrors the app shell and Home layout so the first paint does not jump when data arrives.
function WorkspaceSkeleton() {
  return <div className="flex h-screen w-screen overflow-hidden bg-ground" role="status" aria-label="Loading your workspace">
    <span className="sr-only">Loading your workspace…</span>
    <div aria-hidden="true" className="hidden md:flex">
      <div className="w-14 border-r border-rail-border" />
      <div className="my-3 ml-2.5 w-[224px] rounded-2xl bg-sidebar-bg p-4 space-y-3">
        <div className="h-9 w-36 rounded-lg bg-sidebar-card-bg" />
        {[0,1,2,3].map(row=><div key={row} className="h-7 rounded-lg bg-sidebar-card-bg/70" />)}
      </div>
    </div>
    <div aria-hidden="true" className="flex-1 min-w-0 overflow-hidden bg-canvas md:my-3 md:mx-3 md:rounded-2xl md:border md:border-border">
      <div className="flex h-14 items-center justify-between border-b border-border px-6 md:px-10">
        <div className="kyu-skeleton h-4 w-32 rounded-md" />
        <div className="kyu-skeleton h-8 w-8 rounded-full md:w-64" />
      </div>
      <div className="space-y-6 px-6 py-6 md:px-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className={bone+" h-[220px] lg:col-span-8"} />
          <div className={bone+" hidden h-[220px] lg:col-span-4 lg:block"} />
        </div>
        <div className="kyu-skeleton h-6 w-28 rounded-md" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0,1,2].map(card=><div key={card} className={bone+" h-36"} />)}
        </div>
      </div>
    </div>
    <div aria-hidden="true" className="fixed bottom-6 left-4 right-4 h-16 rounded-full border border-border/40 bg-surface md:hidden" />
    <div aria-hidden="true" className="kyu-peek pointer-events-none fixed inset-0 grid place-items-center md:pl-[280px]">
      <div className="flex flex-col items-center gap-1.5 rounded-3xl bg-surface/85 px-6 pb-4 pt-3 shadow-[0_24px_48px_-28px_rgba(20,27,46,0.35)] ring-1 ring-hairline backdrop-blur-sm">
        <KyuMascot pose="laptop" size={92} priority />
        <p className="text-xs font-semibold text-muted">Opening your folder…</p>
      </div>
    </div>
  </div>;
}

export function TaskStatusBanner() {
  const error=useAcademicStore(s=>s.taskError);
  const pending=useAcademicStore(s=>s.pendingIds.length>0);
  const providerReady=useAcademicStore(s=>s.providerReady);
  if(providerReady && !error) return <div className="h-4 md:h-6" />;
  return <div className="px-6 pt-3 md:px-10 text-xs text-muted space-y-2">
    {!providerReady && <p>Google course sync setup is pending. Your personal tasks remain available. <Link href="/settings?tab=account-connections" className="text-link underline">View connection</Link></p>}
    {error && <div role="alert" className="mt-2 rounded-xl border border-border bg-surface p-3 text-ink">{error} <button type="button" disabled={pending} className="font-semibold text-link underline disabled:opacity-50" onClick={()=>void useAcademicStore.getState().loadTasks()}>Reload tasks</button> · <Link href="/sign-in" className="text-link underline">Sign in</Link></div>}
  </div>;
}
