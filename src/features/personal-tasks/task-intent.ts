import { manilaDate } from "./contract";

/** A personal task the assistant offers to add. Nothing is saved until the student confirms it. */
export type TaskProposal = { title: string; dueDate: string | null };

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const WEEKDAY = "(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|rsday|urday)?";
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";

const ASKS = [
  /^(?:please\s+|can you\s+|could you\s+|kyu,?\s+)*(?:add|create|make|set|put|save|new)\s+(?:me\s+)?(?:up\s+)?(?:a\s+|an\s+)?(?:new\s+)?(?:personal\s+)?(?:task|to-?do|reminder)\b\s*(?:(?:to|for|called|named|that says)\b\s*)?[:\-–]?\s*/i,
  /^(?:please\s+|can you\s+|could you\s+|kyu,?\s+)*remind me\s+(?:to\s+)?/i,
];

function addDays(date: string, days: number): string {
  const day = new Date(date + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

function weekdayIndex(word: string): number {
  return WEEKDAYS.findIndex(name => name.startsWith(word.toLowerCase().slice(0, 3)));
}

function validDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month && date.getUTCDate() === day ? date.toISOString().slice(0, 10) : null;
}

type DateRule = { pattern: RegExp; resolve: (match: RegExpExecArray, today: string) => string | null };

const DATE_RULES: DateRule[] = [
  { pattern: /\b(?:on|by|due|before)?\s*(\d{4})-(\d{2})-(\d{2})\b/i, resolve: m => validDate(+m[1], +m[2] - 1, +m[3]) },
  { pattern: new RegExp(`\\b(?:on|by|due|before)?\\s*${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, "i"), resolve: (m, today) => {
    const month = MONTHS.findIndex(name => name.startsWith(m[1].toLowerCase().slice(0, 3)));
    const year = m[3] ? +m[3] : +today.slice(0, 4);
    const date = validDate(year, month, +m[2]);
    return date && !m[3] && date < today ? validDate(year + 1, month, +m[2]) : date;
  } },
  { pattern: /\b(?:on|by|due|before)?\s*(today|tonight|this evening)\b/i, resolve: (_m, today) => today },
  { pattern: /\b(?:on|by|due|before)?\s*(?:tomorrow|tmrw|tmr)\b/i, resolve: (_m, today) => addDays(today, 1) },
  { pattern: /\bin\s+(\d{1,3})\s+days?\b/i, resolve: (m, today) => addDays(today, +m[1]) },
  { pattern: /\b(?:by|before)?\s*next week\b/i, resolve: (_m, today) => addDays(today, 7) },
  { pattern: new RegExp(`\\b(?:on|by|due|before|this)?\\s*(next\\s+)?${WEEKDAY}\\b`, "i"), resolve: (m, today) => {
    const target = weekdayIndex(m[2]);
    const current = new Date(today + "T00:00:00Z").getUTCDay();
    const ahead = (target - current + 7) % 7 || 7;
    return addDays(today, m[1] ? (ahead < 7 ? ahead + 7 : ahead) : ahead);
  } },
];

/**
 * Recognizes "add a task to…" and "remind me to…" requests and drafts the task without a model call.
 * Dates are read in Asia/Manila. Anything else returns null and goes to the study assistant as usual.
 */
export function parseTaskIntent(text: string, now: Date = new Date()): TaskProposal | null {
  const question = text.trim().replace(/\s+/g, " ");
  const ask = ASKS.map(pattern => pattern.exec(question)).find(Boolean);
  if (!ask) return null;
  let rest = question.slice(ask[0].length);
  const today = manilaDate(now.toISOString());
  let dueDate: string | null = null;
  for (const rule of DATE_RULES) {
    const match = rule.pattern.exec(rest);
    if (!match) continue;
    const resolved = rule.resolve(match, today);
    if (!resolved) continue;
    dueDate = resolved;
    rest = (rest.slice(0, match.index) + " " + rest.slice(match.index + match[0].length));
    break;
  }
  const title = rest.replace(/\s+/g, " ").replace(/^[\s:,.\-–"']+|[\s:,.!?\-–"']+$/g, "").replace(/\s+(?:on|by|due|before|at)$/i, "").trim();
  if (!title) return null;
  return { title: [...(title[0].toUpperCase() + title.slice(1))].slice(0, 300).join(""), dueDate };
}
