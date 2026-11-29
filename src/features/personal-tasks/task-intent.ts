import { manilaDate } from "./contract";

/** A personal task the assistant offers to add. Nothing is saved until the student confirms it. */
export type TaskProposal = { title: string; dueDate: string | null };

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const WEEKDAY = "(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|rsday|urday)?";
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";

const LEAD = String.raw`^(?:(?:please|pls|hey|kyu|can you|could you|would you|will you|i want you to|i need you to|help me)[\s,]+)*`;
const REMIND = new RegExp(String.raw`${LEAD}remind me\s+(?:to\s+)?`, "i");
const VERB = new RegExp(String.raw`${LEAD}(?:add|create|make|put|set up|set|save|schedule|log|note down|note|write down|new)\b\s*`, "i");
const TASK_WORD = /\b(?:task|to-?do|reminder)s?(?:\s+list)?\b/i;
const FILLER = /^(?:(?:me|up|a|an|the|new|sample|test|quick|simple|personal|another|one)\s+)+/i;
const PLACE = /\s*\b(?:on|in|into|to|under|for)\s+(?:my\s+)?(?:own\s+)?(?:personal\s+)?(?:work|my work|tasks?|to-?dos?(?:\s+list)?|list|planner|checklist|account)\b\s*/gi;
const CONNECTOR = /^(?:to|for|called|named|titled|that says|saying|about|which is|:|-|–)\s*/i;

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
  let rest = text.trim().replace(/\s+/g, " ");
  const remind = REMIND.exec(rest);
  const verb = remind ? null : VERB.exec(rest);
  if (!remind && !(verb && TASK_WORD.test(rest.slice(verb[0].length)))) return null;
  rest = rest.slice((remind ?? verb)![0].length);

  const today = manilaDate(now.toISOString());
  let dueDate: string | null = null;
  for (const rule of DATE_RULES) {
    const match = rule.pattern.exec(rest);
    if (!match) continue;
    const resolved = rule.resolve(match, today);
    if (!resolved) continue;
    dueDate = resolved;
    rest = rest.slice(0, match.index) + " " + rest.slice(match.index + match[0].length);
    break;
  }

  // "add a task to X", "add X to my tasks" and "remind me to X" all name the task on one side of the word "task".
  let title = rest;
  const word = remind ? null : TASK_WORD.exec(rest);
  if (word) {
    const after = rest.slice(word.index + word[0].length).replace(PLACE, " ").trim().replace(CONNECTOR, "").trim();
    const before = rest.slice(0, word.index).replace(PLACE, " ").replace(FILLER, "").replace(/(?:\s*\b(?:on|in|into|to|under|for|a|an|my|the|personal|new|sample|test))+\s*$/i, "").trim();
    title = after || before;
  }
  title = title.replace(PLACE, " ").replace(/\s+/g, " ").replace(/^[\s:,.\-–"']+|[\s:,.!?\-–"']+$/g, "").replace(/\s+(?:on|by|due|before|at)$/i, "").trim();
  return { title: title ? [...(title[0].toUpperCase() + title.slice(1))].slice(0, 300).join("") : "", dueDate };
}
