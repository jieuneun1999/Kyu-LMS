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
  const assistantEnabled = useUIStore((s) => s.assistantEnabled);
  if (!assistantEnabled) return null;

  return (
    <button
      type="button"
      onClick={() => openAIWithContext(context || null)}
      className={cn(
        "flex items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-textPrimary transition-all hover:bg-canvas hover:border-divider-dash focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-primary shadow-2xs cursor-pointer",
        className
      )}
      aria-label="Open contextual academic assistant"
    >
      <SoftSparkleIcon className="h-3.5 w-3.5 text-link" />
      <span>{label}</span>
    </button>
  );
}
