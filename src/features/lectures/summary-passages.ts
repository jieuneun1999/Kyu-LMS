import type { LectureSegment } from "./domain";

/** The study relay accepts at most five passages of 8,000 characters; a little headroom is kept for the time labels. */
export const SUMMARY_PASSAGES = 5;
export const SUMMARY_PASSAGE_CHARS = 7600;

export const SUMMARY_QUERY = [
  "Write a study summary of this lecture recording for the class.",
  "The passages are the recording's transcript in time order; each line starts with its time in the recording.",
  "Use only what the transcript says. Never add concepts, examples, assignments or deadlines that are not in it.",
  "Use short sections with plain headings, and include a section only when the transcript supports it:",
  "Overview; Key concepts; Explanations and examples; Definitions or formulas; Takeaways; Follow-up the instructor mentioned.",
  "Keep the instructor's terminology. Put [N] after each point, where N is the passage it came from.",
].join(" ");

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
