export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured. Follow docs/M1_BACKEND.md.");
  if (!key.startsWith("sb_publishable_") && !key.startsWith("eyJ")) throw new Error("Use a Supabase publishable API key.");
  return { url, key };
}
