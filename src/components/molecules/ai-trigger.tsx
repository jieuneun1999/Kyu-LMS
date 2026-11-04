"use client";

import { SoftSparkleIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";
import { useUIStore, type AIContext } from "@/stores/ui-store";

interface AITriggerProps {
  className?: string;
  context?: AIContext;
  label?: string;
}

export function AITrigger({
  className,
  context,
  label = "Ask AI",
}: AITriggerProps) {
  const openAIWithContext = useUIStore((s) => s.openAIWithContext);

  return (
    <button
      type="button"
      onClick={() => openAIWithContext(context || null)}
      className={cn(
        "flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 transition-all hover:bg-slate-50 hover:border-slate-300 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-[#265dad] shadow-2xs cursor-pointer",
        className
      )}
      aria-label="Open contextual academic assistant"
    >
      <SoftSparkleIcon className="h-3.5 w-3.5 text-[#265dad]" />
      <span>{label}</span>
    </button>
  );
}
