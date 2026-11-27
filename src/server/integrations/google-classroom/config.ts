import "server-only";
import { GoogleConnectionError } from "./oauth";
import { isUuid } from "@/features/personal-tasks/contract";

export function googleSubmissionPilot() {
  const { GOOGLE_SUBMISSION_PILOT_ENABLED: enabled, GOOGLE_SUBMISSION_PILOT_OWNER: owner,
    GOOGLE_SUBMISSION_PILOT_COURSE: course, GOOGLE_SUBMISSION_PILOT_SUB: sub } = process.env;
  if (enabled !== "true" || !isUuid(owner) || !course || !/^[0-9]{1,32}$/.test(course) ||
    !sub || !/^[0-9]{1,32}$/.test(sub)) return null;
  return { owner, course, sub };
}

const SITE_URL_ENV = "NEXT_PUBLIC_SITE_URL";

export function googleConfig() {
  const clientId = process.env.GOOGLE_CLASSROOM_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLASSROOM_CLIENT_SECRET;
  const encodedKey = process.env.GOOGLE_CLASSROOM_TOKEN_KEY;
  const redirectUri = process.env.GOOGLE_CLASSROOM_REDIRECT_URI;
  const origin = process.env[SITE_URL_ENV];
  const serviceKey = process.env.SUPABASE_SECRET_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!clientId || !clientId.endsWith(".apps.googleusercontent.com") || !clientSecret ||
    !encodedKey || !/^[A-Za-z0-9+/]{43}=$/.test(encodedKey) || !redirectUri || !origin || !serviceKey || !supabaseUrl ||
    process.env.GOOGLE_CLASSROOM_PILOT_ENABLED !== "true") throw new GoogleConnectionError("UNAVAILABLE");
  try {
    const site = new URL(origin);
    const callback = new URL(redirectUri);
    const loopback = site.protocol === "http:" && ["localhost", "127.0.0.1"].includes(site.hostname);
    const packagedLocal = process.env.KYU_GOOGLE_CLASSROOM_PACKAGED_LOOPBACK === "true" &&
      origin === "http://127.0.0.1:3444" && redirectUri === `${origin}/api/connections/google/callback`;
    if (site.origin !== origin || site.username || site.password ||
      callback.href !== `${origin}/api/connections/google/callback` ||
      (site.protocol !== "https:" && (!loopback || (process.env.NODE_ENV === "production" && !packagedLocal)))) throw new Error();
    const key = Buffer.from(encodedKey, "base64");
    if (key.length !== 32) throw new Error();
    return { clientId, clientSecret, redirectUri, origin, key, serviceKey, supabaseUrl };
  } catch {
    throw new GoogleConnectionError("UNAVAILABLE");
  }
}
