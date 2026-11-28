import "server-only";
import { createHmac } from "node:crypto";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { classroomJoinCode } from "./enrollment-provider";
import type { googleConnection } from "./connection";

type Config = ReturnType<typeof googleConnection>["config"];

export function classroomEnrollmentKey() {
  const key = process.env.KYU_GOOGLE_CLASS_ENROLLMENT_KEY;
  const version = process.env.KYU_GOOGLE_CLASS_ENROLLMENT_KEY_VERSION ?? "1";
  if (!key || !/^[0-9a-fA-F]{64}$/.test(key) || !/^[a-zA-Z0-9_-]{1,32}$/.test(version)) return null;
  return { key: Buffer.from(key, "hex"), version };
}

export function enrollmentDigest(key: NonNullable<ReturnType<typeof classroomEnrollmentKey>>, code: string) {
  return createHmac("sha256", key.key).update(`kyu:classroom-enrollment:${key.version}:${code}`).digest("hex");
}

export async function classroomEnrollmentCommand(
  config: Config, userId: string,
  action: "enable" | "disable" | "status" | "replace" | "resolve" | "claim" | "resume" | "release",
  args: Record<string, unknown> = {},
): Promise<unknown> {
  const { supabaseUrl, serviceKey } = config;
  const response = await fetch(new URL("/rest/v1/rpc/kyu_classroom_enrollment", supabaseUrl), {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
    headers: {
      apikey: serviceKey,
      "Content-Type": "application/json",
      ...(serviceKey.startsWith("eyJ") ? { Authorization: `Bearer ${serviceKey}` } : {}),
    },
    body: JSON.stringify({ p_action: action, p_user: userId, p_args: args }),
  });
  if (!response.ok) throw new Error("Classroom enrollment storage is unavailable.");
  return response.json();
}

export async function enrollmentSync(
  config: Config, userId: string, grant: { accountId: string; sub: string },
) {
  const key = classroomEnrollmentKey();
  if (!key) return null;
  const optIn = await classroomEnrollmentCommand(config, userId, "status", { accountId: grant.accountId }).catch(() => null);
  if (!isObject(optIn) || !isUuid(optIn.generation)) return null;
  const generation = optIn.generation;
  let snapshot: { observedAt: string; mappings: { courseId: string; digest: string }[] } | null = null;
  return {
    observe(courses: unknown[]) {
      if (courses.length > 500) return;
      snapshot = {
        observedAt: new Date().toISOString(),
        mappings: courses.flatMap(course => {
          if (!isObject(course) || course.ownerId !== grant.sub || course.courseState !== "ACTIVE" ||
            typeof course.id !== "string") return [];
          const code = classroomJoinCode(course.enrollmentCode);
          return code ? [{ courseId: course.id, digest: enrollmentDigest(key, code) }] : [];
        }),
      };
    },
    async save() {
      if (!snapshot) return;
      await classroomEnrollmentCommand(config, userId, "replace", {
        accountId: grant.accountId, generation, keyVersion: key.version, ...snapshot,
      });
    },
  };
}
