import { createClient } from "@/lib/supabase/server";
import { authenticatedStudent } from "@/server/auth/identity";
import { apiSuccess, apiError } from "@/server/http";

export async function GET() {
  const student = await authenticatedStudent();
  if (!student) return apiError("UNAUTHENTICATED", "Sign in to access your account.", 401);
  const supabase = await createClient();
  const { data: accounts } = await supabase
    .from("connected_accounts")
    .select("last_sync_at")
    .eq("user_id", student.id)
    .in("connection_status", ["connected", "read_only"]);

  let syncedAt: string | null = null;
  for (const account of accounts ?? []) {
    if (account.last_sync_at && (!syncedAt || Date.parse(account.last_sync_at) > Date.parse(syncedAt))) {
      syncedAt = account.last_sync_at;
    }
  }

  return apiSuccess({ student, academicData: { mode: "live", syncedAt } });
}
