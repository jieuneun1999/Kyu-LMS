import { academicRequest } from "@/server/integrations/google-classroom/request";
import { inspectSimulatedSubmission, submitToSimulatedLms } from "@/server/integrations/simulated-lms/submission";

export const runtime = "nodejs";
type Context = { params: Promise<{ itemId: string }> };

export async function GET(request: Request, { params }: Context) {
  const { itemId } = await params;
  return academicRequest(request, false, (owner) => inspectSimulatedSubmission(owner, itemId));
}

export async function PUT(request: Request, { params }: Context) {
  const { itemId } = await params;
  return academicRequest(request, true, (owner) => submitToSimulatedLms(owner, itemId, request));
}
