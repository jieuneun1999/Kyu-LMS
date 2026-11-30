import { isUuid } from "@/features/personal-tasks/contract";

/** Class-list consent starts on an activity page; this cookie value sends the professor back there. */
export function activityReturnValue(courseId: unknown, itemId: unknown) {
  return isUuid(courseId) && isUuid(itemId) ? `activity:${courseId}:${itemId}` : null;
}

export function activityReturnPath(value: string | undefined) {
  const [kind, courseId, itemId, ...rest] = value?.split(":") ?? [];
  return kind === "activity" && !rest.length && isUuid(courseId) && isUuid(itemId)
    ? `/teacher/classes/${courseId}/activities/${itemId}` : null;
}
