import { academicRequest } from "@/server/integrations/google-classroom/request";
import { syncConnectedAccount } from "@/server/sync/service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return academicRequest(request, true, (ownerId) =>
    syncConnectedAccount({ userId: ownerId, provider: "simulated_lms", trigger: "manual" }),
  );
}
