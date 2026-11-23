import { isObject } from "./contract";

export const STUDY_DEADLINE_MS = 50_000;
export const STUDY_COOLDOWN_MS = 5000;
export const STUDY_QUESTION_LIMIT = 1500;
export const STUDY_CONTEXT_ANSWER_LIMIT = 2400;
export const STUDY_CONTEXT_TOKEN_LIMIT = 25_000;

export type StudyTurn = { question: string; answer: string };

export function courseStudyReply(content: string) {
  return content.replace(/(^|[ \t]+|(?<=[.,!?;:]))\[\d+\](?=$|[\s.,!?;:])/gm, "").replace(/[ \t]+([.,!?])/g, "$1").trim();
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
