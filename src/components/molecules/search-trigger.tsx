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
        "flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-textTertiary transition-all hover:border-divider-dash hover:text-textSecondary focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-primary shadow-2xs cursor-pointer",
        className
      )}
      aria-label="Open search dialog"
    >
      <SoftSearchIcon className="h-3.5 w-3.5 text-textSecondary" />
      <span className="text-textSecondary">Search tasks, courses, updates...</span>
      <kbd className="ml-auto hidden rounded border border-border bg-canvas px-1.5 py-0.5 text-[10px] font-mono text-textSecondary md:inline-block">
        Ctrl+K
      </kbd>
    </button>
  );
}
