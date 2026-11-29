"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { KyuMascot, type KyuPose } from "./kyu-mascot";

export type KyuStage = { from: number; pose: KyuPose; label: string };

/** Milliseconds since mount, ticking while the caller shows a working state. */
export function useElapsed(tick = 250) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const timer = window.setInterval(() => setElapsed(performance.now() - started), tick);
    return () => window.clearInterval(timer);
  }, [tick]);
  return elapsed;
}

export function currentStage(stages: KyuStage[], elapsed: number) {
  return Math.max(0, stages.findLastIndex(stage => elapsed >= stage.from));
}

/** Every pose stays mounted so a stage change is a crossfade, not an image swap. */
export function KyuPoseStack({ stages, current, size, className }: {
  stages: KyuStage[]; current: number; size: number; className?: string;
}) {
  return (
    <div aria-hidden="true" className={cn("kyu-ponder relative shrink-0", className)} style={{ width: size, height: Math.round(size * 0.9) }}>
      {stages.map((stage, index) => (
        <span key={stage.pose + index} data-on={index === current ? "" : undefined} className="kyu-pose absolute inset-x-0 bottom-0 flex justify-center">
          <KyuMascot pose={stage.pose} size={size} className="drop-shadow-[0_6px_10px_rgba(20,27,46,0.12)]" />
        </span>
      ))}
    </div>
  );
}
