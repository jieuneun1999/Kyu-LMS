export function safeMeetUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const code = /^https:\/\/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})\/?$/.exec(raw.trim());
  return code ? "https://meet.google.com/" + code[1] : null;
}
