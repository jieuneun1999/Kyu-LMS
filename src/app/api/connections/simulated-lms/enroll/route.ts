import { isObject } from "@/features/personal-tasks/contract";
import { academicRequest } from "@/server/integrations/google-classroom/request";
import { joinSimulatedClass, parseJoinCode } from "@/server/integrations/simulated-lms/enrollment";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return academicRequest(request, true, async (ownerId) => {
    const input: unknown = await request.json().catch(() => null);
    return joinSimulatedClass(ownerId, parseJoinCode(isObject(input) ? input.joinCode : undefined));
  });
}
