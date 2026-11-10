"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAcademicStore } from "@/stores/academic-store";
import { useUIStore } from "@/stores/ui-store";
import type { AcademicItem } from "@/features/academic-items/types";
export function PersonalTaskActions({item}:{item:AcademicItem}) {
  const [confirm,setConfirm]=useState(false);
  const router=useRouter();
  const pending=useAcademicStore(s=>s.pendingIds.includes(item.id));
  const remove=useAcademicStore(s=>s.deleteTask);
  const edit=useUIStore(s=>s.editTask);
  return <div className="space-y-3 rounded-2xl border border-border bg-surface p-5 text-sm">
    <p className="text-muted">Priority: {item.priority ?? "normal"}. Saved in Kyu. Personal completion never submits coursework.</p>
    <div className="flex flex-wrap gap-3">
      <button type="button" disabled={pending} onClick={()=>edit(item.id)} className="rounded-xl border border-border px-4 py-2 font-semibold text-link disabled:opacity-50">Edit task</button>
      <button type="button" disabled={pending} onClick={()=>setConfirm(true)} className="rounded-xl border border-border px-4 py-2 font-semibold text-danger disabled:opacity-50">Delete task</button>
    </div>
    {confirm && <div role="group" aria-label="Confirm task deletion" className="space-y-3 border-t border-border pt-3">
      <p>Delete “{item.title}”? This removes the saved task and its personal progress.</p>
      <div className="flex gap-3">
        <button type="button" disabled={pending} onClick={async()=>{if(await remove(item.id))router.replace("/work");}} className="rounded-xl bg-danger px-4 py-2 font-semibold text-white disabled:opacity-50">{pending ? "Deleting…" : "Confirm delete"}</button>
        <button type="button" disabled={pending} onClick={()=>setConfirm(false)} className="rounded-xl border border-border px-4 py-2">Keep task</button>
      </div>
    </div>}
  </div>;
}
