import { isSupabasePublicKey } from "./public-key";

export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured. Follow docs/M1_BACKEND.md.");
  if (!isSupabasePublicKey(key)) throw new Error("Use a Supabase publishable API key or legacy anon key.");
  return { url, key };
}

export function supabaseCookieOptions() {
  return { secure: process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") === true };
}
