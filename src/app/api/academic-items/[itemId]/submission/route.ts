import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { googleSubmission } from "@/server/integrations/google-classroom/submission";

export const runtime = "nodejs";
type Context = { params: Promise<{ itemId: string }> };

export async function GET(request: Request, { params }: Context) {
  const { itemId } = await params;
  return academicRequest(request, false, (owner, client) => googleSubmission(owner, client, itemId, "inspect", request));
}

export async function PUT(request: Request, { params }: Context) {
  const { itemId } = await params;
  return academicRequest(request, true, (owner, client) => googleSubmission(owner, client, itemId, "upload", request));
}

export async function POST(request: Request, { params }: Context) {
  const { itemId } = await params;
  const action = new URL(request.url).searchParams.get("action");
  return academicRequest(request, true, (owner, client) => {
    if (action !== "attach" && action !== "turn_in") throw new AcademicError("INVALID_INPUT", "Unknown submission action.", 400);
    return googleSubmission(owner, client, itemId, action, request);
  });
}
