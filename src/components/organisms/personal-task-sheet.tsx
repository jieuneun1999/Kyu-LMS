"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { SoftCloseIcon, SoftFileTextIcon, SoftPaperclipIcon } from "@/components/atoms";
import { SoftDropdown, DropdownOption } from "@/components/molecules";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import { cn } from "@/lib/utils";
import {
  formatAttachmentSize,
  isImageAttachment,
  manilaDate,
  parseTaskDraft,
  PERSONAL_ATTACHMENT_ACCEPT,
  PERSONAL_ATTACHMENT_MAX_BYTES,
  PERSONAL_ATTACHMENT_MAX_COUNT,
} from "@/features/personal-tasks/contract";
import type { AcademicItem } from "@/features/academic-items/types";

interface StagedAttachment {
  id: string;
  file: File;
  previewUrl: string | null;
}

const ALLOWED_CLIENT_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "pdf",
  "docx",
  "pptx",
  "xlsx",
  "txt",
  "md",
  "csv",
]);

export function PersonalTaskSheet() {
  const {taskSheetOpen, editingTaskId}=useUIStore();
  const item=useAcademicStore(state=>state.items.find(task=>task.id===editingTaskId));
  if(!taskSheetOpen) return null;
  if(editingTaskId && (!item || item.isDemo || item.source!=="personal")) return null;
  return <PersonalTaskForm key={editingTaskId ?? "new"} item={item} />;
}
function PersonalTaskForm({item}:{item?:AcademicItem}) {
  const setTaskSheetOpen=useUIStore(s=>s.setTaskSheetOpen);
  const {
    courses,
    saveTask,
    uploadTaskAttachment,
    deleteTaskAttachment,
    pendingIds,
    taskError,
    taskErrorCode,
    clearTaskError,
  }=useAcademicStore();
  const courseColors=useThemeStore(s=>s.courseColors);
  const customCourseColors=useThemeStore(s=>s.customCourseColors);
  const workspaceTheme=useThemeStore(s=>s.workspaceTheme);
  const workspaceFrame=useThemeStore(s=>s.workspaceFrame);
  const isDark=useResolvedDarkMode();
  const [title,setTitle]=useState(item?.title ?? "");
  const [courseId,setCourseId]=useState(item?.courseId === "personal" ? "" : item?.courseId ?? "");
  const [dueDate,setDueDate]=useState(item?.dueAt ? manilaDate(item.dueAt.toISOString()) : "");
  const [notes,setNotes]=useState(item?.description ?? "");
  const [stagedFiles,setStagedFiles]=useState<StagedAttachment[]>([]);
  const [removedIds,setRemovedIds]=useState<string[]>([]);
  const [dragOver,setDragOver]=useState(false);
  const [uploadingFiles,setUploadingFiles]=useState(false);
  const [activeTaskId,setActiveTaskId]=useState<string|undefined>(item?.id);
  const [formError,setFormError]=useState<string|null>(null);
  const inputRef=useRef<HTMLInputElement>(null);
  const fileInputRef=useRef<HTMLInputElement>(null);
  const dialogRef=useRef<HTMLDivElement>(null);
  const submitting=useRef(false);
  const request=useRef<{body:string;id:string}|null>(null);
  const savedTargetRef=useRef<AcademicItem|null>(item ?? null);
  const originalVersion=useRef(item?.version);
  const stagedRef=useRef<StagedAttachment[]>([]);
  const liveSavedItem=useAcademicStore(state=>activeTaskId ? state.items.find(task=>task.id===activeTaskId) : undefined);
  const savedAttachments=(liveSavedItem?.personalAttachments ?? item?.personalAttachments ?? []).filter(att=>!removedIds.includes(att.id));
  const pending=uploadingFiles || pendingIds.includes(activeTaskId ?? "new");

  useEffect(()=>{
    stagedRef.current=stagedFiles;
  },[stagedFiles]);

  useEffect(()=>{
    return ()=>{
      for (const entry of stagedRef.current) {
        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      }
    };
  },[]);

  const stageIncomingFiles=(incoming:FileList|File[])=>{
    const list=Array.from(incoming);
    if (list.length===0) return;
    let remainingSlots=PERSONAL_ATTACHMENT_MAX_COUNT - (savedAttachments.length + stagedFiles.length);
    const nextStaged:StagedAttachment[]=[];
    let errorMsg:string|null=null;
    for (const file of list) {
      if (remainingSlots<=0) {
        errorMsg=`You can attach up to ${PERSONAL_ATTACHMENT_MAX_COUNT} files per personal task.`;
        break;
      }
      const ext=file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_CLIENT_EXTENSIONS.has(ext)) {
        errorMsg="Supported files: PNG, JPG, GIF, WebP, PDF, DOCX, PPTX, XLSX, TXT, MD, or CSV.";
        continue;
      }
      if (file.size<1) {
        errorMsg=`"${file.name}" is empty.`;
        continue;
      }
      if (file.size>PERSONAL_ATTACHMENT_MAX_BYTES) {
        errorMsg=`"${file.name}" exceeds the 5 MB per-file limit.`;
        continue;
      }
      remainingSlots-=1;
      const previewUrl=isImageAttachment(file.type) || ["png","jpg","jpeg","gif","webp"].includes(ext)
        ? URL.createObjectURL(file)
        : null;
      nextStaged.push({id:crypto.randomUUID(),file,previewUrl});
    }
    if (nextStaged.length>0) setStagedFiles(prev=>[...prev,...nextStaged]);
    setFormError(errorMsg);
  };

  const removeStagedFile=(id:string)=>{
    setStagedFiles(prev=>{
      const target=prev.find(f=>f.id===id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter(f=>f.id!==id);
    });
  };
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
    const targetItem=savedTargetRef.current;
    const priority=targetItem ? (targetItem.priority ?? "normal") : "normal";
    const progress=targetItem ? targetItem.personalProgress : "todo";
    const parsed=parseTaskDraft({title,description:notes,dueDate:dueDate || null,courseId:courseId || null,priority,progress});
    if(!parsed.ok){setFormError(parsed.message);return;}
    const body=JSON.stringify(parsed.value);
    if(!request.current || request.current.body!==body) request.current={body,id:crypto.randomUUID()};
    submitting.current=true;
    setUploadingFiles(true);
    setFormError(null);
    const savedItem=await saveTask(
      parsed.value,
      request.current.id,
      targetItem?.id,
      targetItem ? (originalVersion.current ?? targetItem.version) : undefined
    );
    if (!savedItem) {
      submitting.current=false;
      setUploadingFiles(false);
      return;
    }
    savedTargetRef.current=savedItem;
    setActiveTaskId(savedItem.id);
    originalVersion.current=savedItem.version;

    for (const attId of [...removedIds]) {
      const updated=await deleteTaskAttachment(savedItem.id,attId);
      if (!updated) {
        submitting.current=false;
        setUploadingFiles(false);
        return;
      }
      savedTargetRef.current=updated;
      originalVersion.current=updated.version;
      setRemovedIds(prev=>prev.filter(id=>id!==attId));
    }

    for (const entry of [...stagedFiles]) {
      const updated=await uploadTaskAttachment(savedItem.id,entry.file,entry.id);
      if (!updated) {
        submitting.current=false;
        setUploadingFiles(false);
        return;
      }
      savedTargetRef.current=updated;
      originalVersion.current=updated.version;
      removeStagedFile(entry.id);
    }

    submitting.current=false;
    setUploadingFiles(false);
    handleClose();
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
      <div className="my-auto flex w-full max-w-lg max-h-[90dvh] flex-col overflow-hidden rounded-3xl border border-hairline bg-surface shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* 1. Modal Header (Exact Baseline Title & Subtext) */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-hairline px-4 py-3.5 sm:px-6 sm:py-4 bg-canvas/30">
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
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-4 sm:p-6 text-xs" aria-busy={pending}>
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

          {/* Attachments (optional) Upload Zone */}
          <div className="space-y-2">
            <label
              htmlFor="task-attachments-input"
              className="block font-semibold text-ink text-xs"
            >
              Attachments (optional)
            </label>
            <input
              ref={fileInputRef}
              id="task-attachments-input"
              type="file"
              multiple
              disabled={pending}
              accept={PERSONAL_ATTACHMENT_ACCEPT}
              onChange={(e) => {
                if (e.target.files) stageIncomingFiles(e.target.files);
                e.target.value = "";
              }}
              className="sr-only"
            />
            <div
              role="button"
              tabIndex={0}
              aria-label="Add images or files"
              onClick={() => !pending && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !pending) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!pending) setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (!pending && e.dataTransfer.files?.length) {
                  stageIncomingFiles(e.dataTransfer.files);
                }
              }}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-2xl border border-dashed px-4 py-5 text-center transition-colors cursor-pointer select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring/40",
                dragOver
                  ? "border-primary bg-today-band/50"
                  : "border-hairline bg-canvas/35 hover:border-primary/60 hover:bg-canvas/60"
              )}
            >
              <SoftPaperclipIcon className="h-4 w-4 text-muted mb-0.5" />
              <p className="text-xs font-bold text-ink">Add images or files</p>
              <p className="text-[11px] text-muted">
                Click to browse or drag and drop
              </p>
            </div>

            {(savedAttachments.length > 0 || stagedFiles.length > 0) && (
              <ul className="space-y-1.5 pt-0.5" aria-label="Task attachments">
                {savedAttachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-hairline bg-canvas/50 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isImageAttachment(att.mime_type) && activeTaskId ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={`/api/personal-tasks/${encodeURIComponent(activeTaskId)}/attachments/${encodeURIComponent(att.id)}?disposition=inline`}
                          alt={att.file_name}
                          className="h-8 w-8 shrink-0 rounded-lg object-cover border border-hairline"
                        />
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-muted">
                          <SoftFileTextIcon className="h-3.5 w-3.5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-ink">
                          {att.file_name}
                        </p>
                        <p className="text-[10px] text-muted">
                          {formatAttachmentSize(att.size_bytes)} · Saved
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={`Remove ${att.file_name}`}
                      onClick={() => setRemovedIds((prev) => [...prev, att.id])}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-danger hover:bg-danger-bg transition-colors cursor-pointer"
                    >
                      <SoftCloseIcon className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}

                {stagedFiles.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-primary/25 bg-today-band/30 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {entry.previewUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={entry.previewUrl}
                          alt={entry.file.name}
                          className="h-8 w-8 shrink-0 rounded-lg object-cover border border-hairline"
                        />
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-link">
                          <SoftFileTextIcon className="h-3.5 w-3.5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-ink">
                          {entry.file.name}
                        </p>
                        <p className="text-[10px] text-muted">
                          {formatAttachmentSize(entry.file.size)} · Ready to save
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={`Remove ${entry.file.name}`}
                      onClick={() => removeStagedFile(entry.id)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-danger hover:bg-danger-bg transition-colors cursor-pointer"
                    >
                      <SoftCloseIcon className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {(formError || taskError) && <p role="alert" className="text-danger">{formError || taskError}</p>}
          {item && taskErrorCode==="CONFLICT" && <div className="space-y-2 text-muted">
            <p>The saved task changed. Reloading replaces your draft with its latest saved version.</p>
            <button type="button" className="min-h-[44px] rounded-xl border border-hairline px-3 py-2 font-semibold text-link" onClick={()=>{
              setTitle(item.title);setNotes(item.description ?? "");setCourseId(item.courseId==="personal" ? "" : item.courseId);setDueDate(item.dueAt ? manilaDate(item.dueAt.toISOString()) : "");originalVersion.current=item.version;request.current=null;setFormError(null);clearTaskError();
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
