import { isObject } from "@/features/personal-tasks/contract";
import { academicRequest } from "@/server/integrations/google-classroom/request";
import { logConnectEvent, SimulatedLmsError } from "@/server/integrations/simulated-lms/config";
import { joinSimulatedClass, parseJoinCode } from "@/server/integrations/simulated-lms/enrollment";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return academicRequest(request, true, async (ownerId) => {
    const input: unknown = await request.json().catch(() => null);
    try {
      const result = await joinSimulatedClass(ownerId, parseJoinCode(isObject(input) ? input.joinCode : undefined));
      logConnectEvent("join", { outcome: result.alreadyEnrolled ? "already_enrolled" : "joined", synced: result.synced });
      return result;
    } catch (error) {
      logConnectEvent("join", { outcome: error instanceof SimulatedLmsError ? error.code.toLowerCase() : "unavailable" });
      throw error;
    }
  });
}
