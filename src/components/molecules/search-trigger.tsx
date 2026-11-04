"use client";

import { SoftSearchIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/stores/ui-store";

interface SearchTriggerProps {
  className?: string;
}

export function SearchTrigger({ className }: SearchTriggerProps) {
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);

  return (
    <button
      type="button"
      onClick={() => setSearchOpen(true)}
      className={cn(
        "flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-400 transition-all hover:border-slate-300 hover:text-slate-600 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-[#265dad] shadow-2xs cursor-pointer",
        className
      )}
      aria-label="Open search dialog"
    >
      <SoftSearchIcon className="h-3.5 w-3.5 text-slate-500" />
      <span className="text-slate-600">Search tasks, courses, updates...</span>
      <kbd className="ml-auto hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 md:inline-block">
        Ctrl+K
      </kbd>
    </button>
  );
}
