import { academicRequest } from "@/server/integrations/google-classroom/request";
import { syncSimulatedLms } from "@/server/integrations/simulated-lms/sync";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return academicRequest(request, true, (ownerId) => syncSimulatedLms(ownerId));
}
