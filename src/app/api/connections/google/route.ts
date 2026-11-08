import { authenticatedStudent } from "@/server/auth/identity";
import { apiError, apiSuccess } from "@/server/http";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const student = await authenticatedStudent();
  if (!student) return apiError("UNAUTHENTICATED", "Sign in to Kyu to view your Google connections.", 401);
  const supabase = await createClient();
  const { data, error } = await supabase.from("connected_accounts")
    .select("id, provider_user_id, display_name, connection_status, scopes, last_sync_at, environment")
    .eq("user_id", student.id).eq("provider", "google_classroom");
  if (error) return apiError("UNAVAILABLE", "Google connection metadata could not be loaded.", 503);
  return apiSuccess({ accounts: data, canSubmit: false, academicDataMode: "demo" });
}
