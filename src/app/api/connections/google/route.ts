import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { CLASSROOM_PDF_SCOPES } from "@/server/integrations/google-classroom/pdf";
import { classroomPdfCourses, classroomPdfOwner } from "@/server/integrations/google-classroom/pdf-policy";

export async function GET(request: Request) {
  return academicRequest(request, false, async (ownerId, client) => {
    const { data, error } = await client.from("connected_accounts")
      .select("id, display_name, connection_status, last_sync_at, scopes")
      .eq("user_id", ownerId).eq("provider", "google_classroom");
    if (error) throw new AcademicError("UNAVAILABLE", "Google connection metadata could not be loaded.");
    const sync = await client.from("connected_accounts").select("id, sync_state, last_sync_error, last_attempt_at")
      .eq("user_id", ownerId).eq("provider", "google_classroom");
    const pdfAccessRequired = classroomPdfOwner(ownerId) && classroomPdfCourses().length > 0 && data.some(account =>
      ["connected", "read_only"].includes(account.connection_status) && !CLASSROOM_PDF_SCOPES.every(scope => account.scopes?.includes(scope)));
    return { accounts: data.map(account => ({ ...account, ...(sync.data?.find(s => s.id === account.id) ?? {}) })),
      canSubmit: false, academicDataMode: "live", syncAvailable: !sync.error, pdfAccessRequired };
  });
}
