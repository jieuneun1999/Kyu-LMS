import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import {
  CLASSROOM_PDF_SCOPES,
  classroomCapabilities,
  missingOptionalClassroomScopes,
} from "@/server/integrations/google-classroom/scopes";

export async function GET(request: Request) {
  return academicRequest(request, false, async (ownerId, client) => {
    const { data, error } = await client.from("connected_accounts")
      .select("id, display_name, connection_status, last_sync_at, scopes")
      .eq("user_id", ownerId).eq("provider", "google_classroom");
    if (error) throw new AcademicError("UNAVAILABLE", "Google connection metadata could not be loaded.");
    const sync = await client.from("connected_accounts").select("id, sync_state, last_sync_error, last_attempt_at")
      .eq("user_id", ownerId).eq("provider", "google_classroom");

    const accounts = data.map(account => {
      const scopes = Array.isArray(account.scopes) ? account.scopes : [];
      return {
        ...account,
        ...(sync.data?.find(s => s.id === account.id) ?? {}),
        capabilities: classroomCapabilities(scopes),
        missingOptionalScopes: missingOptionalClassroomScopes(scopes),
      };
    });

    const activeAccount = accounts.find(account =>
      ["connected", "read_only"].includes(account.connection_status));
    const pdfAccessRequired = accounts.some(account =>
      ["connected", "read_only"].includes(account.connection_status) &&
      !CLASSROOM_PDF_SCOPES.every(scope => account.scopes?.includes(scope)));

    return {
      accounts,
      canSubmit: false,
      academicDataMode: "live",
      syncAvailable: !sync.error,
      pdfAccessRequired,
      capabilities: activeAccount?.capabilities ?? classroomCapabilities([]),
      missingOptionalScopes: activeAccount?.missingOptionalScopes ?? missingOptionalClassroomScopes([]),
    };
  });
}
