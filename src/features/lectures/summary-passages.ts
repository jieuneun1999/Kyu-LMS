import type { LectureSegment } from "./domain";

/** The study relay accepts at most five passages of 8,000 characters; a little headroom is kept for the time labels. */
export const SUMMARY_PASSAGES = 5;
export const SUMMARY_PASSAGE_CHARS = 7600;

/** The relay's summary mode carries the full rules; the query restates the task so it stands on its own. */
export const SUMMARY_QUERY = [
  "Summarize this lecture recording for the class.",
  "The passages are its whole transcript in time order, and each line starts with its time in the recording.",
  "Cover every topic, explanation, example, formula and announcement the instructor gave, in order, using only the transcript.",
  "Keep the instructor's terminology, and cite every passage that holds lecture content.",
].join(" ");

/**
 * A summary that cites too few passages has likely skipped part of the lecture. Passages are balanced by length,
 * so each carries real content; one in four may still be filler, such as a greeting or the wrap-up.
 */
export function coversTranscript(passages: number, citations: number[]) {
  const cited = new Set(citations.filter(source => source >= 1 && source <= passages));
  return passages - cited.size <= Math.floor(passages / 4);
}

const label = (offsetMs: number) => {
  const seconds = Math.floor(offsetMs / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(part => String(part).padStart(2, "0")).join(":");
};
// A single clip can hold up to 8,000 characters, so each line is capped to fit a passage on its own.
const line = (segment: LectureSegment) => ("[" + label(segment.offset_ms) + "] " + segment.content.trim()).slice(0, SUMMARY_PASSAGE_CHARS);

export type SummaryPassages = {
  passages: { source: number; text: string }[];
  /** For each passage, the sequence of its first segment; citations point there. */
  starts: number[];
  /** "full" when every segment is included, "sampled" when the transcript was too long and evenly spaced segments were kept. */
  coverage: "full" | "sampled";
};

type Group = { first: number; text: string };
const overflows = (groups: Group[]) => groups.some(group => group.text.length > SUMMARY_PASSAGE_CHARS);

/** Fills passages in order up to the cap; used when the balanced split pushes one passage just over it. */
function fill(segments: LectureSegment[]): Group[] {
  const groups: Group[] = [];
  for (const segment of segments) {
    const text = line(segment);
    const last = groups[groups.length - 1];
    if (last && last.text.length + 1 + text.length <= SUMMARY_PASSAGE_CHARS) last.text += "\n" + text;
    else groups.push({ first: segment.sequence, text });
  }
  return groups;
}

function pack(segments: LectureSegment[]): Group[] {
  const lines = segments.map(line);
  const total = lines.reduce((sum, text) => sum + text.length + 1, 0);
  const count = Math.min(SUMMARY_PASSAGES, segments.length);
  const groups: number[][] = Array.from({ length: count }, () => []);
  let used = 0;
  lines.forEach((text, index) => {
    // Chronological, balanced by length, and never leaving a later group empty.
    const byLength = Math.min(count - 1, Math.floor(used / (total / count)));
    const slot = Math.max(byLength, count - (lines.length - index));
    groups[Math.min(slot, count - 1)].push(index);
    used += text.length + 1;
  });
  const filled = groups.filter(group => group.length);
  return filled.map(group => ({ first: segments[group[0]].sequence, text: group.map(i => lines[i]).join("\n") }));
}

/** Builds relay passages from one finished recording's whole transcript, in time order. */
export function buildSummaryPassages(segments: LectureSegment[]): SummaryPassages {
  const ordered = [...segments].sort((a, b) => a.sequence - b.sequence).filter(segment => segment.content.trim());
  if (!ordered.length) return { passages: [], starts: [], coverage: "full" };
  const arrange = (list: LectureSegment[]) => {
    const balanced = pack(list);
    if (!overflows(balanced)) return balanced;
    const filled = fill(list);
    return filled.length <= SUMMARY_PASSAGES ? filled : null;
  };
  let kept = ordered;
  let groups = arrange(kept);
  while (!groups) {
    const keep = Math.max(1, Math.floor(kept.length * 0.85));
    kept = Array.from({ length: keep }, (_, i) => ordered[Math.round(i * (ordered.length - 1) / Math.max(1, keep - 1))]);
    groups = arrange(kept);
  }
  return {
    passages: groups.map((group, index) => ({ source: index + 1, text: group.text })),
    starts: groups.map(group => group.first),
    coverage: kept.length === ordered.length ? "full" : "sampled",
  };
}

export type SummaryPart = { kind: "space" | "word"; text: string } | { kind: "cite"; text: string; passage: number };

/** Splits a generated summary into words, whitespace and [N] passage markers, keeping every character in order. */
export function summaryParts(text: string): SummaryPart[] {
  return text.split(/(\[\d+\]|\s+)/).filter(Boolean).map(part => {
    if (!part.trim()) return { kind: "space", text: part };
    const marker = /^\[(\d+)\]$/.exec(part);
    return marker ? { kind: "cite", text: part, passage: Number(marker[1]) } : { kind: "word", text: part };
  });
}
