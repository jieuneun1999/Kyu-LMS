/** Validates a same-origin relative redirect path so open redirects are never followed. */
export function sanitizeNext(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) return "";
  const localOrigin = "http://coursebridge.invalid";
  const target = URL.parse(trimmed, localOrigin);
  if (!target || target.origin !== localOrigin || target.pathname.startsWith("//")) return "";
  return target.pathname + target.search + target.hash;
}

/** Appends a sanitized `next` parameter when navigating between /login and /register. */
export function withNext(path: string, next: string): string {
  const safe = sanitizeNext(next);
  return safe ? `${path}?next=${encodeURIComponent(safe)}` : path;
}
