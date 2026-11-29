import "server-only";
import { markAccountDue, syncConnectedAccount } from "@/server/sync/service";
import { CourseBridgeClient } from "./client";
import { SimulatedLmsError } from "./config";
import { SIMULATED_ENROLLMENT_SCOPE, simulatedLmsConnection } from "./connection";

const JOIN_CODE = /^[A-Z2-9]{6}$/;
const INLINE_SYNC_MS = 20_000;

export function parseJoinCode(value: unknown): string {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!JOIN_CODE.test(code)) throw new SimulatedLmsError("INVALID_INPUT", "Class codes are 6 letters or numbers, like ABC123.");
  return code;
}

/**
 * Joins a Simulated Microsoft Teams class for the linked student, then syncs right away. Simulated Microsoft Teams takes the student from the
 * token, never from Kyu. If the inline sync does not finish, the scheduler picks the account up on its next tick.
 */
export async function joinSimulatedClass(userId: string, joinCode: string) {
  const connection = simulatedLmsConnection();
  const grant = await connection.accessGrant(userId);
  if (!grant.scopes.includes(SIMULATED_ENROLLMENT_SCOPE)) throw new SimulatedLmsError("PERMISSION_REQUIRED");
  const joined = await new CourseBridgeClient(connection.config.baseUrl, grant.accessToken).enroll(joinCode);

  let synced = false;
  try {
    const result = await syncConnectedAccount({ userId, provider: "simulated_lms", trigger: "manual", signal: AbortSignal.timeout(INLINE_SYNC_MS) });
    synced = result.status === "succeeded";
  } catch {}
  if (!synced) await markAccountDue(grant.accountId);

  return {
    course: { title: joined.course.title, code: joined.course.code, section: joined.course.section },
    alreadyEnrolled: joined.alreadyEnrolled,
    synced,
  };
}
