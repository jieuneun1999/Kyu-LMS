export function siteUrl() {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) throw new Error("Configure NEXT_PUBLIC_SITE_URL before using email authentication.");
  return new URL(value).origin;
}
