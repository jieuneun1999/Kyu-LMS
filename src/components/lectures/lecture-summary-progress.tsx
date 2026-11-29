"use client";

import { elapsedTime, type LectureSegment } from "@/features/lectures/domain";
import { currentStage, KyuPoseStack, useElapsed, type KyuStage } from "@/components/mascot/kyu-working";
import { cn } from "@/lib/utils";

// The relay call is one request, so the stages follow its usual shape over time rather than measured progress.
const STAGES: (KyuStage & { step: string })[] = [
  { from: 0, pose: "reading", label: "Kyu is reading the transcript", step: "Read" },
  { from: 2600, pose: "magnifier", label: "Kyu is finding the key ideas", step: "Key ideas" },
  { from: 6000, pose: "study", label: "Kyu is writing your summary", step: "Write" },
];
const SLOW_MS = 16000;
const TAPE_LINES = 5;
const SWEEP_MS = 1100;

export function LectureSummaryProgress({ segments }: { segments: LectureSegment[] }) {
  const elapsed = useElapsed();
  const current = currentStage(STAGES, elapsed);
  const stage = STAGES[current];
  const writing = current === STAGES.length - 1;
  const tape = segments.slice(0, TAPE_LINES);
  const sweeps = Math.floor(elapsed / SWEEP_MS);
  const reading = tape.length ? sweeps % tape.length : 0;
  const passes = tape.length ? Math.floor(sweeps / tape.length) : 0;
  const span = segments.length ? elapsedTime(segments[0].offset_ms) + "–" + elapsedTime(segments[segments.length - 1].offset_ms + segments[segments.length - 1].duration_ms) : "";

  return (
    <div className="kyu-fade-in space-y-4">
      <div className="flex items-center gap-4">
        <KyuPoseStack stages={STAGES} current={current} size={78} />
        <div className="min-w-0 space-y-2">
          <p role="status" className="text-sm font-semibold text-balance text-textPrimary">
            {elapsed >= SLOW_MS ? "Still writing. Longer lectures take a little more time" : stage.label}
            <span aria-hidden="true" className="kyu-dots ml-1.5 inline-flex gap-0.5 align-middle text-textSecondary"><i /><i /><i /></span>
          </p>
          <ol className="flex items-center gap-x-1.5 whitespace-nowrap text-[11px] font-semibold" aria-label="Summary steps">
            {STAGES.map((entry, index) => (
              <li key={entry.step} className={cn("flex items-center gap-1.5 transition-colors duration-300",
                index < current ? "text-success" : index === current ? "text-textPrimary" : "text-textTertiary")}
                aria-current={index === current ? "step" : undefined}>
                <span aria-hidden="true" className={cn("size-1.5 rounded-full", index === current ? "kyu-step-live bg-primary" : "bg-current")} />
                {entry.step}
                {index < STAGES.length - 1 && <span aria-hidden="true" className="ml-0.5 h-px w-3 bg-border sm:w-4" />}
              </li>
            ))}
          </ol>
        </div>
      </div>

      {tape.length > 0 && (
        <div aria-hidden="true" className={cn("relative rounded-xl border border-border/70 bg-canvas/60 px-3.5 py-3", !writing && "kyu-aura")}>
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-textTertiary">
            <span>Transcript</span>
            <span className="tabular-nums">{segments.length} {segments.length === 1 ? "passage" : "passages"} · {span}</span>
          </div>
          <div className={cn("kyu-tape relative space-y-1", writing && "kyu-tape-done")}>
            {tape.map((segment, index) => (
              <p key={segment.sequence} data-active={!writing && index === reading ? "" : undefined}
                data-read={writing || index < reading || passes > 0 ? "" : undefined}
                className="kyu-read flex text-xs leading-relaxed text-textTertiary" style={{ "--sweep": SWEEP_MS + "ms" } as React.CSSProperties}>
                <span className="kyu-read-time mr-2 shrink-0 tabular-nums transition-colors duration-300">{elapsedTime(segment.offset_ms)}</span>
                <span className="kyu-read-text min-w-0 truncate">{segment.content}</span>
              </p>
            ))}
          </div>
        </div>
      )}

      <div aria-hidden="true" className={cn("space-y-2 transition-opacity duration-300", writing ? "opacity-100" : "opacity-40")}>
        {[94, 82, 88, 58].map((width, index) => (
          <span key={width} className={cn("block h-2 rounded-full", writing ? "kyu-shimmer kyu-write" : "bg-border/70")}
            style={{ width: width + "%", animationDelay: writing ? `${index * 160}ms, ${index * 520}ms` : undefined }} />
        ))}
      </div>
    </div>
  );
}
