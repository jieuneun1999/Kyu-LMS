import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { simulatedLmsAvailable } from "@/server/integrations/simulated-lms/config";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return academicRequest(request, false, async (ownerId, client) => {
    const { data, error } = await client.from("connected_accounts")
      .select("id, display_name, connection_status, last_sync_at, scopes, sync_state, last_sync_error, last_attempt_at")
      .eq("user_id", ownerId).eq("provider", "simulated_lms");
    if (error) throw new AcademicError("UNAVAILABLE", "Simulated LMS connection metadata could not be loaded.");
    return { accounts: data, available: simulatedLmsAvailable(), mode: "simulation" };
  });
}
