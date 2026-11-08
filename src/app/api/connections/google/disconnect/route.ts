import { authenticatedStudent } from "@/server/auth/identity";
import { apiError, apiSuccess } from "@/server/http";
import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { requireSameOrigin } from "@/server/integrations/google-classroom/oauth";
import { connectionError } from "@/server/integrations/google-classroom/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const student = await authenticatedStudent();
    if (!student) return apiError("UNAUTHENTICATED", "Sign in to Kyu before disconnecting Google Classroom.", 401);
    const connection = googleConnection();
    requireSameOrigin(request, connection.config.origin);
    return apiSuccess(await connection.disconnect(student.id));
  } catch (error) {
    return connectionError(error);
  }
}
