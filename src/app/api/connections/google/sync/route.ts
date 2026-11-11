import { academicRequest } from "@/server/integrations/google-classroom/request";
import { syncGoogleClassroom } from "@/server/integrations/google-classroom/sync";

export const runtime = "nodejs";
export async function POST(request: Request) {
  return academicRequest(request, true, ownerId => syncGoogleClassroom(ownerId));
}
