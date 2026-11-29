import { academicRequest } from "@/server/integrations/google-classroom/request";
import { recordWorkspaceActivity } from "@/server/sync/service";

export const runtime = "nodejs";

/** Sent every 15 s while a Kyu tab is visible, so that student's accounts stay in the fast "watching" sync tier. */
export async function POST(request: Request) {
  return academicRequest(request, true, async (ownerId) => {
    await recordWorkspaceActivity(ownerId);
    return { watching: true };
  });
}
