"use client";

import { useState } from "react";
import { SoftChevronDownIcon } from "@/components/atoms";
import { recordingPhase, type LectureRecording, type RecordingStatus } from "@/features/lectures/domain";
import type { LectureTag } from "@/features/lectures/types";
import { cn } from "@/lib/utils";
import { LecturePill } from "./lecture-pill";

const timeZone = "Asia/Manila";
const day = new Intl.DateTimeFormat("en-PH", { timeZone, weekday: "short", month: "short", day: "numeric", year: "numeric" });
const clock = new Intl.DateTimeFormat("en-PH", { timeZone, hour: "numeric", minute: "2-digit", hour12: true });

type Tag = { label: string; tone: LectureTag["tone"]; dot?: boolean };
const STATUS: Record<RecordingStatus, Tag> = {
  recording: { label: "Live", tone: "info", dot: true },
  processing: { label: "Saving", tone: "info" },
  completed: { label: "Saved", tone: "success" },
  incomplete: { label: "Partly saved", tone: "warning" },
  failed: { label: "Not saved", tone: "warning" },
};

// A recording with no failed clips and no saved speech heard only silence; that is not an error.
function statusTag(recording: LectureRecording): Tag {
  const phase = recordingPhase(recording);
  if (phase === "failed" && recording.failed_clips === 0 && !recording.audio_lost) return { label: "No speech", tone: "neutral" };
  return STATUS[phase];
}

function duration(ms: number) {
  const seconds = Math.round(ms / 1000);
  if (!seconds) return null;
  return seconds < 60 ? seconds + " sec" : Math.floor(seconds / 60) + " min " + String(seconds % 60).padStart(2, "0") + " sec";
}

function facts(recording: LectureRecording) {
  return [
    duration(recording.duration_ms),
    recording.segment_count === 1 ? "1 passage" : recording.segment_count + " passages",
    recording.attempts > 1 ? "resumed " + (recording.attempts - 1) + "×" : null,
    recording.legacy ? "earlier capture" : null,
  ].filter(Boolean).join(" · ");
}

export function recordingWarning(recording: LectureRecording | null) {
  if (!recording) return null;
  const phase = recordingPhase(recording);
  if (phase === "failed" && recording.segment_count === 0) {
    return recording.failed_clips || recording.audio_lost ? "No speech was saved because the audio could not be processed." : null;
  }
  if (!recording.audio_lost && recording.failed_clips === 0) return null;
  const clips = recording.failed_clips === 1 ? "1 audio clip did not save" : recording.failed_clips > 1 ? recording.failed_clips + " audio clips did not save" : "capture stopped unexpectedly";
  return "Some speech is missing because " + clips + ". The transcript shows only saved passages.";
}

export function LectureRecordings({ recordings, selected, onSelect, embedded = false }: {
  recordings: LectureRecording[]; selected: LectureRecording | null; onSelect: (id: string) => void; embedded?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!selected) return null;
  const groups = new Map<string, LectureRecording[]>();
  for (const recording of recordings) {
    const label = day.format(new Date(recording.created_at));
    groups.set(label, [...(groups.get(label) ?? []), recording]);
  }
  const status = statusTag(selected);
  return (
    <section aria-label="Recording history" className={embedded ? "bg-surface" : "rounded-2xl border border-border/70 bg-surface shadow-2xs"}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5">
        <div className="min-w-0 text-xs">
          <p className="font-bold text-textPrimary">
            Recording · {day.format(new Date(selected.created_at))}, {clock.format(new Date(selected.started_at))}
          </p>
          <p className="text-textSecondary">{facts(selected)}</p>
        </div>
        <div className="flex items-center gap-2">
          <LecturePill label={status.label} tone={status.tone} dot={status.dot} />
          {recordings.length > 1 && (
            <button type="button" aria-expanded={open} aria-controls="lecture-recording-history" onClick={() => setOpen(value => !value)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-link hover:bg-hover sm:min-h-[30px]">
              History · {recordings.length}
              <SoftChevronDownIcon className={cn("h-3.5 w-3.5 transition-transform duration-200", open && "rotate-180")} />
            </button>
          )}
        </div>
      </div>
      {open && recordings.length > 1 && (
        <div id="lecture-recording-history" className="animate-in fade-in slide-in-from-top-2 max-h-72 overflow-y-auto border-t border-border custom-scrollbar">
          {[...groups].map(([label, rows]) => (
            <div key={label}>
              <p className="sticky top-0 bg-surface px-4 pb-1 pt-2.5 text-[11px] font-bold text-textTertiary">{label}</p>
              <ul className="pb-1.5">
                {rows.map(recording => {
                  const tag = statusTag(recording);
                  const current = recording.id === selected.id;
                  return (
                    <li key={recording.id}>
                      <button type="button" aria-current={current ? "true" : undefined}
                        onClick={() => { onSelect(recording.id); setOpen(false); }}
                        className={cn("flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-xs transition-colors hover:bg-hover",
                          current && "bg-canvas")}>
                        <span className="min-w-0">
                          <span className={cn("block tabular-nums", current ? "font-bold text-textPrimary" : "font-semibold text-textPrimary")}>
                            {clock.format(new Date(recording.started_at))}
                          </span>
                          <span className="block text-textSecondary">{facts(recording)}</span>
                        </span>
                        <LecturePill label={tag.label} tone={tag.tone} dot={tag.dot} className="text-[10px]" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
