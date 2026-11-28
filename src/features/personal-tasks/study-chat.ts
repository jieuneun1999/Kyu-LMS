import { isObject } from "./contract";

export const STUDY_DEADLINE_MS = 50_000;
export const STUDY_COOLDOWN_MS = 5000;
export const STUDY_QUESTION_LIMIT = 1500;
export const STUDY_CONTEXT_ANSWER_LIMIT = 2400;
export const STUDY_CONTEXT_TOKEN_LIMIT = 25_000;

export type StudyMode = "plan" | "learn" | "practice";
export type StudyModeSelection = StudyMode | "auto";

export function resolveStudyMode(question: string, selection: StudyModeSelection, previous?: Exclude<StudyMode, "plan">): StudyMode {
  if (selection !== "auto") return selection;
  const prompt = question.trim().toLowerCase();
  const asksWhatIsDue = /^what(?:['’]s| is| are)?\s+(?:due|overdue)(?:\s+(?:today|tomorrow|this|next|in|by|for)\b|[?.!]|$)/.test(prompt);
  const asksWhenDue = /^when\b[^.!?]{0,96}\b(?:due|deadline)\b/.test(prompt);
  const asksForDeadlines = /^(?:what|which|list|show|check|review|plan|organize)\b[^.!?]{0,80}\b(?:deadlines|due dates|(?:overdue|outstanding) (?:assignments|tasks|coursework)|upcoming assignments)\b/.test(prompt)
    || /^(?:my|upcoming)\s+deadlines\b/.test(prompt);
  if (asksWhatIsDue || asksWhenDue || asksForDeadlines) return "plan";
  if (/^(?:quiz|test) me\b|\b(?:practice question|practice exercise|practice problem)\b/.test(prompt)) return "practice";
  if (/^(?:(?:can|could|would) you\s+)?(?:explain|define|describe|summarize|teach)\b/.test(prompt)) return "learn";
  return previous ?? "learn";
}

export type StudyTurn = { question: string; answer: string };

export function courseStudyReply(content: string) {
  const contentWithoutSourcePhrases = content.replace(/[ \t]+(?:from|in)(?:[ \t]+\[\d+\])+(?=$|[.!?])/gm, "");
  return contentWithoutSourcePhrases.replace(/(^|[ \t]+|(?<=[.,!?;:]))\[\d+\](?=$|[\s.,!?;:])/gm, "").replace(/[ \t]+([.,!?])/g, "$1").trim();
}

export function studyActionHref(href: string, fitWidth: boolean): string {
  const citation = fitWidth && /^\/api\/ai\/citations\/([a-f0-9-]+)#page=([1-9]\d{0,2})$/.exec(href);
  return citation ? `/sources/${citation[1]}?page=${citation[2]}` : href;
}

export function parseStudyTurn(value: unknown): StudyTurn | null {
  if (!isObject(value) || typeof value.question !== "string" || typeof value.answer !== "string" ||
    !value.question.trim() || !value.answer.trim() ||
    value.question.length > STUDY_QUESTION_LIMIT || value.answer.length > STUDY_CONTEXT_ANSWER_LIMIT) return null;
  return { question: value.question.trim(), answer: value.answer.trim() };
}
