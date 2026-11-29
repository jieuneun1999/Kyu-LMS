"use client";

import type { StudyMode } from "@/features/personal-tasks/study-chat";
import { currentStage, KyuPoseStack, useElapsed, type KyuStage } from "@/components/mascot/kyu-working";
import { cn } from "@/lib/utils";

// One request, so the stages follow its usual shape over time; the first stage names what Kyu is actually reading.
const THINKING: Record<StudyMode, KyuStage[]> = {
  plan: [
    { from: 0, pose: "calendar", label: "Checking your tasks and deadlines" },
    { from: 1800, pose: "thinking", label: "Planning what comes first" },
    { from: 4500, pose: "laptop", label: "Writing your plan" },
  ],
  learn: [
    { from: 0, pose: "reading", label: "Reading your question" },
    { from: 1800, pose: "magnifier", label: "Finding the answer" },
    { from: 4500, pose: "study", label: "Writing an answer" },
  ],
  practice: [
    { from: 0, pose: "reading", label: "Reading your question" },
    { from: 1800, pose: "idea", label: "Making practice questions" },
    { from: 4500, pose: "study", label: "Writing them up" },
  ],
};

export function KyuThinking({ mode }: { mode: StudyMode }) {
  const elapsed = useElapsed();
  const stages = THINKING[mode];
  const current = currentStage(stages, elapsed);
  const writing = current === stages.length - 1;
  return (
    <div className="kyu-fade-in flex items-start gap-2" role="status">
      <KyuPoseStack stages={stages} current={current} size={44} className="-mt-1" />
      <div className="kyu-aura relative w-[74%] space-y-2 rounded-2xl rounded-bl-xs border border-border bg-surface p-3 shadow-2xs">
        <p className="text-[11px] font-semibold text-textSecondary">
          <span key={current} className="kyu-fade-in">{elapsed >= 9000 ? "Still working on it" : stages[current].label}</span>
          <span aria-hidden="true" className="kyu-dots ml-1.5 inline-flex gap-0.5 align-middle"><i /><i /><i /></span>
        </p>
        <span aria-hidden="true" className="flex gap-1">
          {stages.map((stage, index) => (
            <i key={stage.label} className={cn("h-1 rounded-full transition-all duration-500",
              index < current ? "w-3 bg-success" : index === current ? "kyu-bar-live w-5 bg-primary" : "w-3 bg-border")} />
          ))}
        </span>
        {[92, 68].map((width, index) => (
          <span key={width} aria-hidden="true" className={cn("block h-2 rounded-full", writing ? "kyu-shimmer kyu-write" : "bg-border/70")}
            style={{ width: width + "%", animationDelay: writing ? index * 160 + "ms, " + index * 420 + "ms" : undefined }} />
        ))}
      </div>
    </div>
  );
}
