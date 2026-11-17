"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseConfig, supabaseCookieOptions } from "./config";
import type { Database } from "@/types/database-client";

export function createClient() {
  const { url, key } = supabaseConfig();
  return createBrowserClient<Database>(url, key, { cookieOptions: supabaseCookieOptions() });
}
