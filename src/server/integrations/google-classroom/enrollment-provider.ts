import { ProviderError, providerId, type GoogleSubmissionProvider } from "./submission-provider";

export function classroomJoinCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim();
  return /^[a-zA-Z0-9]{6,8}$/.test(code) ? code : null;
}

export async function enrollClassroomStudent(
  provider: Pick<GoogleSubmissionProvider, "request" | "post">,
  courseId: string,
  studentId: string,
  code: string,
  beforeWrite?: () => Promise<void>,
) {
  const path = `courses/${providerId(courseId)}/students`;
  async function readMembership() {
    try {
      const student = await provider.request("classroom", `${path}/me`);
      if (student.courseId !== courseId || student.userId !== studentId) throw new ProviderError(502);
      return true;
    } catch (error) {
      if (error instanceof ProviderError && [403, 404].includes(error.status)) return false;
      throw error;
    }
  }

  if (await readMembership()) return "already_enrolled";
  await beforeWrite?.();
  let mutationFailure: unknown;
  try {
    const search = new URLSearchParams({ enrollmentCode: code });
    await provider.post(`${path}?${search}`, { userId: "me" });
  } catch (error) {
    mutationFailure = error;
  }

  if (await readMembership()) return "joined";
  if (mutationFailure instanceof ProviderError && [400, 403, 404, 409].includes(mutationFailure.status)) {
    return "declined";
  }
  return "unconfirmed";
}
