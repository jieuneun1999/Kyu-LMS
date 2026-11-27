"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { SoftCloseIcon } from "@/components/atoms";
import { SoftDropdown, DropdownOption } from "@/components/molecules";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import { manilaDate, parseTaskDraft } from "@/features/personal-tasks/contract";
import type { TaskPriority } from "@/features/personal-tasks/contract";
import type { AcademicItem, PersonalProgress } from "@/features/academic-items/types";
import { cn } from "@/lib/utils";

export function PersonalTaskSheet() {
  const {taskSheetOpen, editingTaskId}=useUIStore();
  const item=useAcademicStore(state=>state.items.find(task=>task.id===editingTaskId));
  if(!taskSheetOpen) return null;
  if(editingTaskId && (!item || item.isDemo || item.source!=="personal")) return null;
  return <PersonalTaskForm key={editingTaskId ?? "new"} item={item} />;
}
function PersonalTaskForm({item}:{item?:AcademicItem}) {
  const setTaskSheetOpen=useUIStore(s=>s.setTaskSheetOpen);
  const {courses,saveTask,pendingIds,taskError,taskErrorCode,clearTaskError}=useAcademicStore();
  const courseColors=useThemeStore(s=>s.courseColors);
  const customCourseColors=useThemeStore(s=>s.customCourseColors);
  const workspaceTheme=useThemeStore(s=>s.workspaceTheme);
  const workspaceFrame=useThemeStore(s=>s.workspaceFrame);
  const isDark=useResolvedDarkMode();
  const [title,setTitle]=useState(item?.title ?? "");
  const [courseId,setCourseId]=useState(item?.courseId === "personal" ? "" : item?.courseId ?? "");
  const [dueDate,setDueDate]=useState(item?.dueAt ? manilaDate(item.dueAt.toISOString()) : "");
  const [progress,setProgress]=useState<PersonalProgress>(item?.personalProgress ?? "todo");
  const [priority,setPriority]=useState<TaskPriority>(item?.priority ?? "normal");
  const [notes,setNotes]=useState(item?.description ?? "");
  const [formError,setFormError]=useState<string|null>(null);
  const inputRef=useRef<HTMLInputElement>(null);
  const dialogRef=useRef<HTMLDivElement>(null);
  const submitting=useRef(false);
  const request=useRef<{body:string;id:string}|null>(null);
  const originalVersion=useRef(item?.version);
  const pending=pendingIds.includes(item?.id ?? "new");
  const courseOptions: DropdownOption[]=[{value:"",label:"None (personal task)"},...courses.filter(c=>!c.isDemo).map(c=>({value:c.id,label:c.code+" — "+c.name,badge:<span style={{backgroundColor:resolveCourseVisuals({course:c,courseColors,customCourseColors,workspaceTheme,workspaceFrame,isDark}).dotHex}} className="h-2 w-2 rounded-full shrink-0"/>}))];
  const handleClose=useCallback(()=>{if(!submitting.current) setTaskSheetOpen(false);},[setTaskSheetOpen]);
  useEffect(()=> {
    const previous=document.activeElement;
    inputRef.current?.focus();
    const keydown=(e:KeyboardEvent)=> {
      if(e.key==="Escape"){e.preventDefault();handleClose();}
      if(e.key==="Tab"){
        const elements=dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]');
        if(!elements?.length) return;
        const first=elements[0],last=elements[elements.length-1];
        if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
      }
    };
    window.addEventListener("keydown",keydown);
    return ()=>{window.removeEventListener("keydown",keydown);if(previous instanceof HTMLElement) previous.focus();};
  },[handleClose]);
  const handleSubmit=async(e:React.FormEvent)=> {
    e.preventDefault();
    if(submitting.current) return;
    const parsed=parseTaskDraft({title,description:notes,dueDate:dueDate || null,courseId:courseId || null,priority,progress});
    if(!parsed.ok){setFormError(parsed.message);return;}
    const body=JSON.stringify(parsed.value);
    if(!request.current || request.current.body!==body) request.current={body,id:crypto.randomUUID()};
    submitting.current=true;
    setFormError(null);
    const result=await saveTask(parsed.value,request.current.id,item?.id,originalVersion.current);
    submitting.current=false;
    if(result) handleClose();
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-task-modal-title"
      className="fixed inset-0 z-[70] flex flex-col items-center overflow-y-auto overscroll-contain p-3 sm:p-4 bg-ink/30 backdrop-blur-xs transition-opacity"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      {/* Centered Overlay Modal Card with Soft Rounded-3XL & 2XL Drop Shadow */}
      <div className="my-auto w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-contain overflow-x-hidden rounded-3xl border border-hairline bg-surface shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* 1. Modal Header (Exact Baseline Title & Subtext) */}
        <div className="flex items-start justify-between gap-3 border-b border-hairline px-4 py-3.5 sm:px-6 sm:py-4 bg-canvas/30">
          <div className="min-w-0">
            <h2
              id="new-task-modal-title"
              className="text-base font-bold tracking-tight text-ink"
            >
              {item ? "Edit personal task" : "New personal task"}
            </h2>
            <p className="mt-0.5 text-xs text-muted leading-normal">
              Stays in Kyu. Never sent to Google Classroom or Teams.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 shrink-0 items-center justify-center rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-focus-ring cursor-pointer"
            aria-label="Close dialog"
          >
            <SoftCloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* 2. Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 text-xs" aria-busy={pending}>
          <fieldset disabled={pending} className="space-y-4">
          {/* Title Input Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="task-title"
              className="block font-semibold text-ink text-xs"
            >
              Title <span className="text-danger">*</span>
            </label>
            <input
              ref={inputRef}
              id="task-title"
              maxLength={300}
              disabled={pending}
              type="text"
              required
              placeholder="What do you need to do?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-faint transition-all focus:border-accent-primary focus:outline-hidden focus:ring-2 focus:ring-focus-ring/15"
            />
          </div>

          {/* Two-Column Row: Course (optional) & Due date picker */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Course Selector using Standardized SoftDropdown Component */}
            <div className="space-y-1.5 min-w-0">
              <label
                className="block font-semibold text-ink text-xs"
              >
                Course (optional)
              </label>
              <SoftDropdown
                label="Select course"
                value={courseId}
                options={courseOptions}
                onChange={(val) => setCourseId(val)}
                fullWidth
                className="min-h-[44px] py-2.5 bg-surface border-hairline"
                menuClassName="max-w-full"
              />
            </div>

            {/* Due Date Picker */}
            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="task-due"
                className="block font-semibold text-ink text-xs"
              >
                Due
              </label>
              <div className="relative">
                <input
                  id="task-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-base sm:text-sm text-ink transition-all focus:border-accent-primary focus:outline-hidden focus:ring-2 focus:ring-focus-ring/15 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <p className="text-[11px] text-muted">Deadlines use 11:59:59 PM Asia/Manila.</p>
          <div className="space-y-1.5">
            <label htmlFor="task-priority" className="block font-semibold text-ink text-xs">Priority</label>
            <select id="task-priority" value={priority} onChange={e=>{const value=e.target.value;if(value==="low" || value==="normal" || value==="high")setPriority(value);}} className="w-full min-h-[44px] rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-base sm:text-sm text-ink">
              <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option>
            </select>
          </div>
          {/* Progress Segmented Control Toggle */}
          <div className="space-y-1.5">
            <label className="block font-semibold text-ink text-xs">
              Progress
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-hairline bg-canvas/70 p-1">
              {(
                [
                  { id: "todo", label: "To do" },
                  { id: "done", label: "Done" },
                ] as const
              ).map((opt) => {
                const isSelected = progress === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setProgress(opt.id)}
                    className={cn(
                      "min-h-[44px] sm:min-h-[38px] rounded-lg text-xs font-semibold transition-all cursor-pointer",
                      isSelected
                        ? "bg-primary text-primary-text shadow-2xs font-bold"
                        : "text-muted hover:text-ink hover:bg-surface/60"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notes (optional) Textarea */}
          <div className="space-y-1.5">
            <label
              htmlFor="task-notes"
              className="block font-semibold text-ink text-xs"
            >
              Notes (optional)
            </label>
            <textarea
              id="task-notes"
              maxLength={10000}
              rows={3}
              placeholder="Add details, links, or reminders..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-faint transition-all focus:border-accent-primary focus:outline-hidden focus:ring-2 focus:ring-focus-ring/15 resize-none leading-relaxed"
            />
          </div>

          {(formError || taskError) && <p role="alert" className="text-danger">{formError || taskError}</p>}
          {item && taskErrorCode==="CONFLICT" && <div className="space-y-2 text-muted">
            <p>The saved task changed. Reloading replaces your draft with its latest saved version.</p>
            <button type="button" className="min-h-[44px] rounded-xl border border-hairline px-3 py-2 font-semibold text-link" onClick={()=>{
              setTitle(item.title);setNotes(item.description ?? "");setCourseId(item.courseId==="personal" ? "" : item.courseId);setDueDate(item.dueAt ? manilaDate(item.dueAt.toISOString()) : "");setProgress(item.personalProgress);setPriority(item.priority ?? "normal");originalVersion.current=item.version;request.current=null;setFormError(null);clearTaskError();
            }}>Reload saved version</button>
          </div>}
          {/* 3. Action Buttons Footer */}
          <div className="flex flex-wrap-reverse sm:flex-row items-center justify-end gap-2.5 sm:gap-3 pt-3 border-t border-hairline">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-muted hover:bg-canvas hover:text-ink transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={pending || !title.trim()}
              className="min-h-[44px] flex-1 sm:flex-initial rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-text shadow-xs transition-all hover:brightness-110 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              {pending ? "Saving…" : "Save task"}
            </button>
          </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}

// Alias export for clarity
export { PersonalTaskSheet as PersonalTaskModal };
