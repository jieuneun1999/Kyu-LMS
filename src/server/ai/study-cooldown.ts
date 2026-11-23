import "server-only";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { STUDY_COOLDOWN_MS } from "@/features/personal-tasks/study-chat";

export function createStudyCooldown(now = () => performance.now()) {
  const slots = new Map<string, number>();

  return async function withCooldown<T>(ownerId: string, work: () => Promise<T>): Promise<T> {
    if ((slots.get(ownerId) ?? -Infinity) > now()) {
      throw new AcademicError("STUDY_COOLDOWN", "Wait for your current answer to finish and give it five seconds before trying again.", 429);
    }

    slots.set(ownerId, Infinity);
    try {
      return await work();
    } finally {
      const expires = now() + STUDY_COOLDOWN_MS;
      slots.set(ownerId, expires);
      setTimeout(() => {
        if (slots.get(ownerId) === expires) slots.delete(ownerId);
      }, STUDY_COOLDOWN_MS).unref();
    }
  };
}

export const withStudyCooldown = createStudyCooldown();
