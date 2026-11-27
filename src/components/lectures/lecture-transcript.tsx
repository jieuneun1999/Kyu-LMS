"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SoftArrowRightIcon, SoftBookmarkIcon, SoftCopyIcon } from "@/components/atoms";
import { elapsedTime, type LectureSegment } from "@/features/lectures/domain";
import { cn } from "@/lib/utils";
import { KyuEmptyState } from "@/components/mascot/kyu-mascot";
import { LecturePill } from "./lecture-pill";

const REVEAL_MS = 1400;

// Words are present in the DOM from the first frame, so assistive technology reads the whole passage while it animates in.
function RevealedText({ text }: { text: string }) {
  const words = text.split(/(\s+)/);
  const count = words.filter(part => part.trim()).length;
  const step = Math.min(42, REVEAL_MS / Math.max(1, count));
  let index = 0;
  return <>{words.map((part, key) => part.trim()
    ? <span key={key} className="kyu-word" style={{ animationDelay: Math.round(index++ * step) + "ms" }}>{part}</span>
    : part)}</>;
}

export function LectureTranscript({ recordingKey, segments, live, transcribing, connected, source, onBookmark, onCopy, bookmarked }: {
  recordingKey: string | null;
  segments: LectureSegment[]; live: boolean; transcribing: boolean; connected: boolean; source: "microphone" | "upload" | null;
  bookmarked: Set<number>;
  onBookmark: (sequence: number) => void;
  onCopy: (text: string) => void;
}) {
  const seen = useRef<{ key: string | null; sequences: Set<number> } | null>(null);
  const [fresh, setFresh] = useState<Set<number>>(() => new Set());
  const [following, setFollowing] = useState(true);
  const [unread, setUnread] = useState(0);
  const tail = useRef<HTMLDivElement>(null);

  // Only passages that arrive while this recording is on screen are revealed; history and a switched recording render at rest.
  useLayoutEffect(() => {
    const sequences = segments.map(segment => segment.sequence);
    if (!seen.current || seen.current.key !== recordingKey) {
      seen.current = { key: recordingKey, sequences: new Set(sequences) };
      setFresh(new Set());
      setUnread(0);
      return;
    }
    const arrived = sequences.filter(sequence => !seen.current!.sequences.has(sequence));
    if (!arrived.length) return;
    arrived.forEach(sequence => seen.current!.sequences.add(sequence));
    setFresh(new Set(arrived));
    if (following) {
      window.requestAnimationFrame(() => tail.current?.scrollIntoView({
        block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      }));
    } else setUnread(count => count + arrived.length);
  }, [segments, recordingKey, following]);

  useEffect(() => {
    if (!fresh.size) return;
    const timer = window.setTimeout(() => setFresh(new Set()), REVEAL_MS + 1200);
    return () => window.clearTimeout(timer);
  }, [fresh]);

  useEffect(() => {
    const node = tail.current;
    if (!node || !live) return;
    const observer = new IntersectionObserver(([entry]) => {
      setFollowing(entry.isIntersecting);
      if (entry.isIntersecting) setUnread(0);
    }, { rootMargin: "0px 0px 120px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [live]);

  return (
    <section className="relative overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-2xs" aria-label="Lecture transcript">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-bold">Transcript</h2>
          <p className="text-[11px] text-textSecondary">
            {source === "upload" ? "Kyu transcription · Instructor-provided audio" : "Kyu transcription · Instructor microphone"}
            {" · Not an official Google Meet transcript"}
          </p>
        </div>
        {live && <LecturePill label={connected ? "Live" : "Checking for updates"} tone="info" dot />}
      </div>
      {segments.length === 0 && !live ? (
        <KyuEmptyState pose="headphones" size={64} className="px-5 py-6" title="No transcript is available for this recording." />
      ) : (
        <ol className="divide-y divide-border" aria-live={live ? "polite" : undefined} aria-relevant="additions">
          {segments.map(segment => {
            const isFresh = fresh.has(segment.sequence);
            return (
              <li key={segment.sequence} id={"segment-" + segment.sequence}
                className={cn("scroll-mt-24 space-y-2 p-4 target:bg-canvas", isFresh && "kyu-passage-fresh")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-link">{elapsedTime(segment.offset_ms)}</span>
                    {isFresh && <span className="kyu-fade-in text-[10px] font-bold text-info">Just transcribed</span>}
                  </span>
                  <div className="flex gap-2 text-textSecondary">
                    <button type="button" title="Bookmark passage" aria-label={"Bookmark passage at " + elapsedTime(segment.offset_ms)}
                      aria-pressed={bookmarked.has(segment.sequence)} className="rounded-lg p-2 hover:bg-hover"
                      onClick={() => onBookmark(segment.sequence)}><SoftBookmarkIcon filled={bookmarked.has(segment.sequence)} className="h-4 w-4" /></button>
                    <button type="button" title="Copy passage" aria-label={"Copy passage at " + elapsedTime(segment.offset_ms)} className="rounded-lg p-2 hover:bg-hover"
                      onClick={() => onCopy(segment.content)}><SoftCopyIcon className="h-4 w-4" /></button>
                  </div>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-textPrimary">
                  {isFresh ? <RevealedText text={segment.content} /> : segment.content}
                </p>
              </li>
            );
          })}
          {live && (
            <li aria-hidden="true" className="p-4">
              {transcribing ? (
                <div className="space-y-2.5">
                  <p className="flex items-center gap-2 text-[11px] font-semibold text-info">
                    <span className="h-1.5 w-1.5 rounded-full bg-current kyu-blink" />Transcribing the latest passage…
                  </p>
                  <span className="kyu-shimmer block h-2.5 w-[92%] rounded-full" />
                  <span className="kyu-shimmer block h-2.5 w-[64%] rounded-full" />
                </div>
              ) : (
                <p className="flex items-center gap-2 text-[11px] font-semibold text-textSecondary">
                  <span className="kyu-listen inline-flex items-end gap-[3px] text-info"><span /><span /><span /></span>
                  {segments.length ? "Listening for the next passage…" : "Listening. The first passage appears here once it is transcribed."}
                </p>
              )}
            </li>
          )}
        </ol>
      )}
      <div ref={tail} aria-hidden="true" className="h-px" />
      {live && unread > 0 && (
        <button type="button" onClick={() => { tail.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); setUnread(0); }}
          className="animate-in fade-in slide-in-from-bottom-2 fixed bottom-24 left-1/2 z-30 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-lg md:bottom-8">
          {unread === 1 ? "1 new passage" : unread + " new passages"}
          <SoftArrowRightIcon className="h-3.5 w-3.5 rotate-90" />
        </button>
      )}
    </section>
  );
}
