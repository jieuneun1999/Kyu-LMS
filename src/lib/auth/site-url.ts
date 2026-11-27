import { safeReturnPath } from "./redirect";

const SITE_URL_ENV = "NEXT_PUBLIC_SITE_URL";

export function siteUrl() {
  const value = process.env[SITE_URL_ENV];
  if (!value) throw new Error("Configure NEXT_PUBLIC_SITE_URL before using email authentication.");
  return new URL(value).origin;
}

export function safeNextPath(input: unknown, fallback = "/home"): string {
  if (input === "/update-password") return "/update-password";
  return safeReturnPath(input, fallback);
}

/**
 * Resolve the canonical redirect origin for auth callbacks, honoring reverse-proxy
 * headers only when they match the configured NEXT_PUBLIC_SITE_URL authority.
 */
export function resolveRedirectOrigin(request?: Request): string {
  const configuredOrigin = siteUrl();
  if (!request) return configuredOrigin;
  const configured = new URL(configuredOrigin);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (
    host === configured.host &&
    (forwardedProto === "https" || forwardedProto === "http") &&
    `${forwardedProto}:` === configured.protocol
  ) {
    return `${forwardedProto}://${host}`;
  }
  return configuredOrigin;
}
