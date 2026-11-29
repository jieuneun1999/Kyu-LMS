/** Kyu's conversational layer: replies that need no model call, the plan window a question asks about, and the occasional meow. */

export type PlanFocus = "overdue" | "today" | "tomorrow" | "week";
export type QuickReply = { kind: "chat" | "guardrail"; content: string };

const CAPABILITIES = [
  "Here’s what I can help with:",
  "• **Deadlines.** Ask “what’s due this week?” or “am I behind on anything?”",
  "• **Your classes.** Ask me to explain a topic from your course materials.",
  "• **Practice.** Say “quiz me on…” and I’ll make a question for you.",
  "• **Reminders.** Say “remind me to…” and I’ll draft a task for you to add.",
].join("\n");

const OFF_SCOPE = "That’s outside what I can help with here. I’m your study buddy in Kyu, so I stick to your deadlines, your class materials, practice questions and reminders. Want help with one of those?";

const said = (text: string) => text.trim().toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ");

// Each rule matches the whole message, so "hi, explain recursion" still reaches the study assistant.
const RULES: { pattern: RegExp; reply: QuickReply }[] = [
  { pattern: /^(?:(?:hi|hello|hey|heya|hiya|yo|sup|good (?:morning|afternoon|evening|day)|kumusta|kamusta|musta|meow)(?: there)?(?: kyu)?[\s!.~,?]*)+(?:kyu[\s!.~?]*)?$/,
    reply: { kind: "chat", content: "Hi there! 👋 What do you need today? I can check what’s due, explain something from your classes, quiz you, or add a reminder." } },
  { pattern: /^(?:(?:hi|hey|hello)[\s,!]*)?(?:kyu[\s,!]*)?(?:how are you|how(?:'re| are) you doing|how's it going|what's up|wassup|kumusta ka)[\s!.?~]*$/,
    reply: { kind: "chat", content: "I’m doing great, thanks for asking! Ready to help whenever you are. What’s on your mind?" } },
  { pattern: /^(?:(?:ok(?:ay)?|oh)[\s,]+)?(?:thanks?|thank you|thank u|ty|tysm|thx|salamat(?: po)?|maraming salamat)(?: (?:so much|a lot|kyu|po|again|for (?:the|your) help))*[\s!.~]*$/,
    reply: { kind: "chat", content: "Anytime! I’m here if you need anything else." } },
  { pattern: /^(?:bye|goodbye|see you|see ya|later|good night|goodnight|gtg|ingat)(?: kyu)?[\s!.~]*$/,
    reply: { kind: "chat", content: "See you! Good luck with your studies." } },
  { pattern: /^(?:ok(?:ay)?|k|kk|cool|nice|great|awesome|got it|alright|all right|sige|noted|sounds good|perfect)[\s!.~]*$/,
    reply: { kind: "chat", content: "Got it! Anything else I can help with?" } },
  { pattern: /^(?:(?:hi|hey|hello)[\s,!]*)?(?:who are you|what are you|what(?:'s| is) your name|what can you do|what do you do|how do(?:es)? (?:this|you|kyu) work|help|help me|what can i ask(?: you)?)[\s!.?]*$/,
    reply: { kind: "chat", content: `I’m Kyu, your study buddy! ${CAPABILITIES}` } },
  { pattern: /\b(?:do|write|answer|finish|complete|submit|take|solve)\s+(?:my|the|this)\s+(?:homework|assignment|essay|exam|quiz|test|activity|project|lab|seatwork|thesis)\b.*\bfor me\b|\b(?:give|send|show) me (?:the )?answers? (?:to|for|key)\b|\banswer key\b/,
    reply: { kind: "guardrail", content: "I can’t do or submit graded work for you, but I can help you get there. Want me to explain the topic, or give you a practice question on it?" } },
  { pattern: /\b(?:change|edit|raise|fix|update)\s+(?:my|their|his|her)\s+grades?\b|\b(?:someone|somebody|another student|other students|classmates?)(?:'s)?\s+(?:grades?|scores?|answers?|submissions?|passwords?)\b/,
    reply: { kind: "guardrail", content: "I can’t change grades or show anyone else’s work. I can only help with your own coursework. Want to check what’s due instead?" } },
  { pattern: /^(?:what(?:'s| is)|how(?:'s| is)) the weather(?: like)?(?: (?:today|tomorrow|tonight|now|outside|in [a-z ]{2,30}))?[\s?!.]*$|\b(?:recipe|lyrics|horoscope|lotto|bitcoin|crypto(?:currency)?|stock prices?|netflix|movie recommendations?|nba|pba)\b|\btell me (?:a )?jokes?\b/,
    reply: { kind: "guardrail", content: OFF_SCOPE } },
];

/** A reply Kyu gives without calling a model, or null when the message needs the planner or the study assistant. */
export function quickReply(text: string): QuickReply | null {
  const message = said(text);
  if (!message || message.length > 160) return null;
  return RULES.find(rule => rule.pattern.test(message))?.reply ?? null;
}

export function planFocus(question: string): PlanFocus {
  const message = said(question);
  if (/\b(?:overdue|past due|late|missed|missing|behind)\b/.test(message)) return "overdue";
  if (/\b(?:tomorrow|tmrw|tmr|bukas)\b/.test(message)) return "tomorrow";
  if (/\b(?:today|tonight|ngayon)\b/.test(message)) return "today";
  return "week";
}

const MEOWS = ["Meow! 🐾", "Purr-fect. Meow~ 🐱", "*happy meow* ✨", "Meow meow, you’ve got this! 🐾", "Mrrp, meow~ 🐱"];

function hash(seed: string): number {
  let value = 2166136261;
  for (const char of seed) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

/** Adds a little meow to about a third of replies. The same reply id always gets the same result. */
export function withMeow(content: string, replyId: string): string {
  if (/meow/i.test(content.slice(-48))) return content;
  const roll = hash(replyId);
  return roll % 3 === 0 ? `${content.trimEnd()}\n\n${MEOWS[(roll >>> 8) % MEOWS.length]}` : content;
}
