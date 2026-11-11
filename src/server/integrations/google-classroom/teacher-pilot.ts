import { GoogleSubmissionProvider, ProviderError, courseworkPath, providerId, providerRecord } from "./submission-provider";

export const TEACHER_SCOPES = [
  "openid", "email", "https://www.googleapis.com/auth/classroom.courses.readonly",
  "https://www.googleapis.com/auth/classroom.coursework.students",
];

async function find(
  provider: GoogleSubmissionProvider, path: string, key: string,
  filters: Record<string, string>, matches: (row: Record<string, unknown>) => boolean,
) {
  let pageToken: string | undefined;
  const results: Record<string, unknown>[] = [];
  for (let page = 0; page < 20; page++) {
    const query = new URLSearchParams({ ...filters, pageSize: "100", ...(pageToken ? { pageToken } : {}) });
    const body = await provider.request("classroom", `${path}?${query}`);
    const rows = body[key] ?? [];
    if (!Array.isArray(rows)) throw new ProviderError(502);
    results.push(...rows.map(providerRecord).filter(matches));
    if (!body.nextPageToken) return results;
    if (typeof body.nextPageToken !== "string" || body.nextPageToken === pageToken) throw new ProviderError(502);
    pageToken = body.nextPageToken;
  }
  throw new ProviderError(502);
}

export async function prepareTeacherPilot(provider: GoogleSubmissionProvider, input: {
  courseId: string; email: string; runId: string; scopes: string[];
}) {
  const courseId = providerId(input.courseId);
  if (!/^[a-z0-9-]{8,48}$/.test(input.runId) ||
    !TEACHER_SCOPES.every(scope => input.scopes.includes(scope) ||
      (scope === "email" && input.scopes.includes("https://www.googleapis.com/auth/userinfo.email")))) throw new ProviderError(403);
  const identity = await provider.request("identity", "userinfo");
  if (typeof identity.email !== "string" || identity.email.toLowerCase() !== input.email.toLowerCase() ||
    identity.email_verified !== true || typeof identity.sub !== "string" || !identity.sub) throw new ProviderError(403);
  const courses = await find(provider, "courses", "courses", { teacherId: "me", courseStates: "ACTIVE" },
    row => row.id === courseId && row.courseState === "ACTIVE");
  if (courses.length !== 1) throw new ProviderError(403);
  const path = `courses/${courseId}/courseWork`;
  const marker = `Kyu pilot receipt ${input.runId}`;
  const existing = await find(provider, path, "courseWork", { courseWorkStates: "PUBLISHED" },
    row => typeof row.description === "string" && row.description.endsWith(marker));
  if (existing.length > 1) throw new ProviderError(409);
  return { existing: existing[0] ? providerId(existing[0].id) : null, marker, path, courseId };
}

export async function publishTeacherPilot(provider: GoogleSubmissionProvider, prepared: Awaited<ReturnType<typeof prepareTeacherPilot>>,
  reserveCreation: () => Promise<void>,
) {
  let id = prepared.existing;
  if (!id) {
    await reserveCreation();
    const created = await provider.post(prepared.path, {
      title: "Kyu pilot · Database design lab",
      description: `Private synthetic test. Attach the sample normalization notes and turn them in.\n\n${prepared.marker}`,
      workType: "ASSIGNMENT", state: "PUBLISHED",
    });
    id = providerId(created.id);
  }
  const saved = await provider.request("classroom", courseworkPath(prepared.courseId, id));
  if (saved.id !== id || saved.courseId !== prepared.courseId || saved.associatedWithDeveloper !== true ||
    saved.workType !== "ASSIGNMENT" || saved.state !== "PUBLISHED" ||
    typeof saved.description !== "string" || !saved.description.endsWith(prepared.marker)) throw new ProviderError(502);
  return { courseId: prepared.courseId, workId: id, associatedWithDeveloper: true, state: "PUBLISHED" };
}
