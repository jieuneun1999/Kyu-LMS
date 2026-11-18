/** Build-time public CDN origin; never a request-controlled proxy destination. */
export function parseAssetOrigin(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const url = new URL(value);
  const local = url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.hostname === "[::1]";
  if (value !== value.trim() || url.username || url.password || url.search || url.hash || url.pathname !== "/"
    || (url.protocol !== "https:" && !(url.protocol === "http:" && local))) {
    throw new Error("KYU_ASSET_ORIGIN must be an HTTPS origin or a loopback HTTP origin, without credentials, path or query.");
  }
  return url.origin;
}
