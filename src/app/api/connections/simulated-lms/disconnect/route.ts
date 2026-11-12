import { academicRequest } from "@/server/integrations/google-classroom/request";
import { simulatedLmsConnection } from "@/server/integrations/simulated-lms/connection";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return academicRequest(request, true, (ownerId) => simulatedLmsConnection().disconnect(ownerId));
}
