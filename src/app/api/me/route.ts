import { authenticatedStudent } from "@/server/auth/identity";
import { apiSuccess, apiError } from "@/server/http";

export async function GET() {
  const student = await authenticatedStudent();
  if (!student) return apiError("UNAUTHENTICATED", "Sign in to access your account.", 401);
  return apiSuccess({ student, academicData: { mode: "demo", syncedAt: null } });
}
