export interface LineRange {
  start: number;
  end: number;
  text: string;
}

export function getLineAtCaret(text: string, caret: number | null): LineRange | null {
  if (caret === null || caret < 0 || caret > text.length) return null;
  const start = text.lastIndexOf("\n", Math.max(0, caret - 1)) + 1;
  const nextNewline = text.indexOf("\n", caret);
  const end = nextNewline < 0 ? text.length : nextNewline;
  return { start, end, text: text.slice(start, end) };
}

export function toggleBulletAtLine(text: string, caret: number | null): { next: string; caret: number } | null {
  const line = getLineAtCaret(text, caret);
  if (!line) return null;
  const hasBullet = /^•\s/.test(line.text);
  const updatedLine = hasBullet ? line.text.replace(/^•\s/, "") : `• ${line.text}`;
  const delta = updatedLine.length - line.text.length;
  const safeCaret = caret ?? line.start;
  return {
    next: text.slice(0, line.start) + updatedLine + text.slice(line.end),
    caret: Math.max(line.start, safeCaret + delta),
  };
}

export function insertTimestampAtCaret(
  text: string,
  caret: number | null,
  formattedTime: string
): { next: string; caret: number } {
  const position = caret === null || caret < 0 || caret > text.length ? text.length : caret;
  const stamp = `[${formattedTime}] `;
  return {
    next: text.slice(0, position) + stamp + text.slice(position),
    caret: position + stamp.length,
  };
}
