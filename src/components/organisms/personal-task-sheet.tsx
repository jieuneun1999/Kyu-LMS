"use client";

import { useEffect, useRef, useState } from "react";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { SoftCloseIcon } from "@/components/atoms";
import { SoftDropdown, DropdownOption } from "@/components/molecules";
import { getPastelScheme } from "@/lib/course-pastels";
import type { PersonalProgress } from "@/features/academic-items/types";
import { cn } from "@/lib/utils";

export function PersonalTaskSheet() {
  const { taskSheetOpen, setTaskSheetOpen } = useUIStore();
  const { courses, items } = useAcademicStore();
  const courseColors = useThemeStore((s) => s.courseColors);

  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [progress, setProgress] = useState<PersonalProgress>("todo");
  const [notes, setNotes] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);

  const courseOptions: DropdownOption[] = [
    {
      value: "",
      label: "None (personal task)",
      badge: (
        <span className="h-2 w-2 rounded-full border border-slate-300 bg-slate-200 shrink-0" />
      ),
    },
    ...courses.map((c) => {
      const colorKey = courseColors[c.id] || "campus-blue";
      const pastel = getPastelScheme(colorKey);
      return {
        value: c.id,
        label: `${c.code} — ${c.name}`,
        badge: (
          <span
            style={{
              backgroundColor: pastel.cardBgHex,
              borderColor: pastel.borderHex,
            }}
            className="h-2 w-2 rounded-full border shrink-0"
          />
        ),
      };
    }),
  ];

  // Focus Title input when modal opens & register Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && taskSheetOpen) {
        handleClose();
      }
    };

    if (taskSheetOpen) {
      window.addEventListener("keydown", handleKeyDown);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [taskSheetOpen]);

  if (!taskSheetOpen) return null;

  const handleClose = () => {
    setTitle("");
    setCourseId("");
    setDueDate("");
    setProgress("todo");
    setNotes("");
    setTaskSheetOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const selectedCourse = courses.find((c) => c.id === courseId);

    const newTask = {
      id: `task-${Date.now()}`,
      type: "personal_task" as const,
      title: title.trim(),
      description: notes.trim() || undefined,
      courseId: selectedCourse?.id || "personal",
      courseName: selectedCourse?.name || "Personal Planning",
      courseCode: selectedCourse?.code || "PLAN",
      source: "personal" as const,
      dueAt: dueDate ? new Date(dueDate) : undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
      personalProgress: progress,
      isDemo: true,
    };

    // Prepend to items list in store
    useAcademicStore.setState({
      items: [newTask, ...items],
    });

    handleClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-task-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/30 backdrop-blur-xs transition-opacity"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      {/* Centered Overlay Modal Card with Soft Rounded-3XL & 2XL Drop Shadow */}
      <div className="w-full max-w-lg rounded-3xl border border-hairline bg-surface shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* 1. Modal Header (Exact Baseline Title & Subtext) */}
        <div className="flex items-start justify-between border-b border-hairline px-6 py-4 bg-canvas/30">
          <div>
            <h2
              id="new-task-modal-title"
              className="text-base font-bold tracking-tight text-ink"
            >
              New personal task
            </h2>
            <p className="mt-0.5 text-xs text-muted leading-normal">
              Stays in QCU Hub. Never sent to Google Classroom or Teams.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-[var(--color-accent-primary)] cursor-pointer"
            aria-label="Close dialog"
          >
            <SoftCloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* 2. Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {/* Title Input Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="task-title"
              className="block font-semibold text-ink text-xs"
            >
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              ref={inputRef}
              id="task-title"
              type="text"
              required
              placeholder="What do you need to do?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink placeholder:text-faint transition-all focus:border-[var(--color-accent-primary)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-accent-primary)]/15"
            />
          </div>

          {/* Two-Column Row: Course (optional) & Due date picker */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Course Selector using Standardized SoftDropdown Component */}
            <div className="space-y-1.5">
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
                className="py-2.5 bg-surface border-hairline"
              />
            </div>

            {/* Due Date Picker */}
            <div className="space-y-1.5">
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
                  className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink transition-all focus:border-[var(--color-accent-primary)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-accent-primary)]/15 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Progress Segmented Control Toggle */}
          <div className="space-y-1.5">
            <label className="block font-semibold text-ink text-xs">
              Progress
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-hairline bg-canvas/70 p-1">
              {(
                [
                  { id: "todo", label: "To do" },
                  { id: "in_progress", label: "In progress" },
                  { id: "done", label: "Done" },
                ] as const
              ).map((opt) => {
                const isSelected = progress === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setProgress(opt.id)}
                    className={cn(
                      "min-h-[38px] rounded-lg text-xs font-semibold transition-all cursor-pointer",
                      isSelected
                        ? "bg-[var(--color-accent-primary)] text-white shadow-2xs font-bold"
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
              rows={3}
              placeholder="Add details, links, or reminders..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink placeholder:text-faint transition-all focus:border-[var(--color-accent-primary)] focus:outline-hidden focus:ring-2 focus:ring-[var(--color-accent-primary)]/15 resize-none leading-relaxed"
            />
          </div>

          {/* 3. Action Buttons Footer */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-hairline">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[44px] rounded-xl border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-muted hover:bg-canvas hover:text-ink transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!title.trim()}
              className="min-h-[44px] rounded-xl bg-[var(--color-accent-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs transition-all hover:brightness-110 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              Save task
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Alias export for clarity
export { PersonalTaskSheet as PersonalTaskModal };
