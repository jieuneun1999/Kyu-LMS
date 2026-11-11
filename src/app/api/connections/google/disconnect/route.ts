import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { academicRequest } from "@/server/integrations/google-classroom/request";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return academicRequest(request, true, ownerId => googleConnection().disconnect(ownerId));
}
