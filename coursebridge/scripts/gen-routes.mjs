// Writes the CourseBridge route handlers (thin wrappers over src/server/*). Run once from coursebridge/.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const routes = {
  "api/health": `import { NextResponse } from "next/server";
import { PROVIDER } from "@/server/config.ts";
import { asService } from "@/server/db.ts";

export async function GET() {
  await asService((tx) => tx.query("select 1"));
  return NextResponse.json({ ok: true, provider: PROVIDER }, { headers: { "Cache-Control": "no-store" } });
}`,

  // ── Student bearer API (consumed by Kyu) ──
  "api/v1/me": `import { okProvider, studentRoute } from "@/server/api.ts";
import { asService, one } from "@/server/db.ts";

export const GET = studentRoute<object>("coursework.read", async (_req, ctx) => {
  const me = await asService((tx) => one<{ id: string; display_name: string; email: string }>(tx, "select id, display_name, email from cb_people where id = $1", [ctx.studentId]));
  return okProvider({ student: { id: me!.id, displayName: me!.display_name, email: me!.email }, scopes: [...ctx.scopes].sort() });
});`,
  "api/v1/courses": `import { okProvider, studentRoute } from "@/server/api.ts";
import { listCourses } from "@/server/student.ts";

export const GET = studentRoute<object>("coursework.read", async (_req, ctx) => okProvider({ courses: await listCourses(ctx.studentId) }));`,
  "api/v1/courses/[courseId]": `import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { getCourse } from "@/server/student.ts";

export const GET = studentRoute<{ courseId: string }>("coursework.read", async (_req, ctx, p) => okProvider({ course: await getCourse(ctx.studentId, uuidParam(p.courseId)) }));`,
  "api/v1/courses/[courseId]/assignments": `import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { listAssignments } from "@/server/student.ts";

export const GET = studentRoute<{ courseId: string }>("coursework.read", async (_req, ctx, p) => okProvider({ assignments: await listAssignments(ctx.studentId, uuidParam(p.courseId)) }));`,
  "api/v1/assignments/[assignmentId]": `import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { getAssignment } from "@/server/student.ts";

export const GET = studentRoute<{ assignmentId: string }>("coursework.read", async (_req, ctx, p) => okProvider(await getAssignment(ctx.studentId, uuidParam(p.assignmentId))));`,
  "api/v1/courses/[courseId]/materials": `import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { listMaterials } from "@/server/student.ts";

export const GET = studentRoute<{ courseId: string }>("materials.read", async (_req, ctx, p) => okProvider({ materials: await listMaterials(ctx.studentId, uuidParam(p.courseId)) }));`,
  "api/v1/materials/[materialId]/content": `import { NextResponse } from "next/server";
import { studentRoute, uuidParam } from "@/server/api.ts";
import { materialContent } from "@/server/student.ts";
import { fileResponse } from "@/server/http.ts";

export const GET = studentRoute<{ materialId: string }>("materials.read", async (_req, ctx, p) => {
  const c = await materialContent(ctx.studentId, uuidParam(p.materialId));
  if (c.kind === "link") return NextResponse.redirect(c.url, 303);
  return fileResponse(c.bytes, c.fileName, c.mimeType, c.sha256, { "X-Material-Version": String(c.version) });
});`,
  "api/v1/courses/[courseId]/announcements": `import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { listAnnouncements } from "@/server/student.ts";

export const GET = studentRoute<{ courseId: string }>("coursework.read", async (_req, ctx, p) => okProvider({ announcements: await listAnnouncements(ctx.studentId, uuidParam(p.courseId)) }));`,
  "api/v1/student/submissions": `import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { createSubmission, listSubmissions } from "@/server/student.ts";

export const GET = studentRoute<object>("coursework.read", async (req, ctx) => {
  const q = new URL(req.url).searchParams.get("assignmentId");
  return okProvider({ submissions: await listSubmissions(ctx.studentId, q ? uuidParam(q) : undefined) });
});

export const POST = studentRoute<object>("submissions.write", async (req, ctx) => {
  const form = await req.formData().catch(() => null);
  const result = await createSubmission(ctx.studentId, req.headers.get("idempotency-key"), form);
  return okProvider(result.body, result.status);
});`,
  "api/v1/student/submissions/[submissionId]": `import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { getSubmission } from "@/server/student.ts";

export const GET = studentRoute<{ submissionId: string }>("coursework.read", async (_req, ctx, p) => okProvider({ submission: await getSubmission(ctx.studentId, uuidParam(p.submissionId)) }));`,
  "api/v1/student/submissions/[submissionId]/unsubmit": `import { okProvider, studentRoute, uuidParam } from "@/server/api.ts";
import { unsubmit } from "@/server/student.ts";

export const POST = studentRoute<{ submissionId: string }>("submissions.write", async (_req, ctx, p) => okProvider({ submission: await unsubmit(ctx.studentId, uuidParam(p.submissionId)) }));`,

  // ── Student session (CourseBridge UI) ──
  "api/v1/student/enrollments": `import { ok, readJson, sessionRoute } from "@/server/api.ts";
import { joinClass } from "@/server/student.ts";

export const POST = sessionRoute<object>("student", async (req, person) => {
  const body = await readJson(req);
  return ok({ course: await joinClass(person.id, String(body.joinCode ?? "").trim().toUpperCase()) }, 201);
});`,
  "api/v1/student/session-submissions": `import { NextResponse } from "next/server";
import { ok, sessionRoute } from "@/server/api.ts";
import { createSubmission } from "@/server/student.ts";

// The CourseBridge student UI turns in with its own session (same idempotent path Kyu uses with a token).
export const POST = sessionRoute<object>("student", async (req, person): Promise<NextResponse> => {
  const form = await req.formData().catch(() => null);
  const result = await createSubmission(person.id, req.headers.get("idempotency-key"), form);
  return ok(result.body, result.status);
});`,
  "api/v1/student/session-submissions/[submissionId]/unsubmit": `import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { unsubmit } from "@/server/student.ts";

export const POST = sessionRoute<{ submissionId: string }>("student", async (_req, person, p) => ok({ submission: await unsubmit(person.id, uuidParam(p.submissionId)) }));`,
  "api/v1/student/session-materials/[materialId]/content": `import { NextResponse } from "next/server";
import { sessionRoute, uuidParam } from "@/server/api.ts";
import { materialContent } from "@/server/student.ts";
import { fileResponse } from "@/server/http.ts";

export const GET = sessionRoute<{ materialId: string }>("student", async (_req, person, p) => {
  const c = await materialContent(person.id, uuidParam(p.materialId));
  if (c.kind === "link") return NextResponse.redirect(c.url, 303);
  return fileResponse(c.bytes, c.fileName, c.mimeType, c.sha256);
});`,

  // ── Teacher session API ──
  "api/v1/teacher/courses": `import { ok, readJson, sessionRoute } from "@/server/api.ts";
import { createCourse, listCourses } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => {
  const status = new URL(req.url).searchParams.get("status") ?? undefined;
  return ok({ courses: await listCourses(t.id, status === "active" || status === "archived" ? status : undefined) });
});
export const POST = sessionRoute<object>("teacher", async (req, t) => ok({ course: await createCourse(t.id, await readJson(req)) }, 201));`,
  "api/v1/teacher/courses/[courseId]": `import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { getCourse, patchCourse } from "@/server/teacher.ts";

export const GET = sessionRoute<{ courseId: string }>("teacher", async (_req, t, p) => ok(await getCourse(t.id, uuidParam(p.courseId))));
export const PATCH = sessionRoute<{ courseId: string }>("teacher", async (req, t, p) => ok({ course: await patchCourse(t.id, uuidParam(p.courseId), await readJson(req)) }));`,
  "api/v1/teacher/courses/[courseId]/join-code": `import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { regenerateJoinCode } from "@/server/teacher.ts";

export const POST = sessionRoute<{ courseId: string }>("teacher", async (_req, t, p) => ok({ course: await regenerateJoinCode(t.id, uuidParam(p.courseId)) }));`,
  "api/v1/teacher/assignments": `import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { createAssignment, listAssignments } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => {
  const q = new URL(req.url).searchParams;
  const courseId = q.get("courseId");
  const state = q.get("state");
  return ok({ assignments: await listAssignments(t.id, { courseId: courseId ? uuidParam(courseId) : undefined, state: state && ["draft", "published", "archived"].includes(state) ? state : undefined }) });
});
export const POST = sessionRoute<object>("teacher", async (req, t) => ok({ assignment: await createAssignment(t.id, await readJson(req)) }, 201));`,
  "api/v1/teacher/assignments/[assignmentId]": `import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { getAssignment, patchAssignment } from "@/server/teacher.ts";

export const GET = sessionRoute<{ assignmentId: string }>("teacher", async (_req, t, p) => ok({ assignment: await getAssignment(t.id, uuidParam(p.assignmentId)) }));
export const PATCH = sessionRoute<{ assignmentId: string }>("teacher", async (req, t, p) =>
  ok({ assignment: await patchAssignment(t.id, uuidParam(p.assignmentId), req.headers.get("if-match"), await readJson(req)) }));`,
  "api/v1/teacher/assignments/[assignmentId]/[transition]": `import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { transitionAssignment } from "@/server/teacher.ts";

export const POST = sessionRoute<{ assignmentId: string; transition: string }>("teacher", async (_req, t, p) =>
  ok({ assignment: await transitionAssignment(t.id, uuidParam(p.assignmentId), p.transition) }));`,
  "api/v1/teacher/assignments/[assignmentId]/submissions": `import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { submissionRoster } from "@/server/teacher.ts";

export const GET = sessionRoute<{ assignmentId: string }>("teacher", async (_req, t, p) => ok({ rows: await submissionRoster(t.id, uuidParam(p.assignmentId)) }));`,
  "api/v1/teacher/submissions/[submissionId]/return": `import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { returnSubmission } from "@/server/teacher.ts";

export const POST = sessionRoute<{ submissionId: string }>("teacher", async (req, t, p) => ok({ submission: await returnSubmission(t.id, uuidParam(p.submissionId), await readJson(req)) }));`,
  "api/v1/teacher/submissions/[submissionId]/file": `import { sessionRoute, uuidParam } from "@/server/api.ts";
import { submissionFile } from "@/server/teacher.ts";
import { fileResponse } from "@/server/http.ts";

export const GET = sessionRoute<{ submissionId: string }>("teacher", async (_req, t, p) => {
  const f = await submissionFile(t.id, uuidParam(p.submissionId));
  return fileResponse(f.bytes, f.fileName, f.mimeType, f.sha256);
});`,
  "api/v1/teacher/materials": `import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { createMaterial, listMaterials } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => ok({ materials: await listMaterials(t.id, uuidParam(new URL(req.url).searchParams.get("courseId"))) }));
export const POST = sessionRoute<object>("teacher", async (req, t) => ok({ material: await createMaterial(t.id, req) }, 201));`,
  "api/v1/teacher/materials/[materialId]": `import { NextResponse } from "next/server";
import { ok, sessionRoute, uuidParam } from "@/server/api.ts";
import { deleteMaterial, patchMaterial } from "@/server/teacher.ts";

export const PATCH = sessionRoute<{ materialId: string }>("teacher", async (req, t, p) => ok({ material: await patchMaterial(t.id, uuidParam(p.materialId), req) }));
export const DELETE = sessionRoute<{ materialId: string }>("teacher", async (_req, t, p) => {
  await deleteMaterial(t.id, uuidParam(p.materialId));
  return new NextResponse(null, { status: 204 });
});`,
  "api/v1/teacher/materials/[materialId]/content": `import { NextResponse } from "next/server";
import { sessionRoute, uuidParam } from "@/server/api.ts";
import { materialFile } from "@/server/teacher.ts";
import { fileResponse } from "@/server/http.ts";

export const GET = sessionRoute<{ materialId: string }>("teacher", async (_req, t, p) => {
  const c = await materialFile(t.id, uuidParam(p.materialId));
  if (c.kind === "link") return NextResponse.redirect(c.url, 303);
  return fileResponse(c.bytes, c.fileName, c.mimeType, c.sha256);
});`,
  "api/v1/teacher/announcements": `import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { createAnnouncement, listAnnouncements } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => ok({ announcements: await listAnnouncements(t.id, uuidParam(new URL(req.url).searchParams.get("courseId"))) }));
export const POST = sessionRoute<object>("teacher", async (req, t) => ok({ announcement: await createAnnouncement(t.id, await readJson(req)) }, 201));`,
  "api/v1/teacher/announcements/[announcementId]": `import { ok, readJson, sessionRoute, uuidParam } from "@/server/api.ts";
import { patchAnnouncement } from "@/server/teacher.ts";

export const PATCH = sessionRoute<{ announcementId: string }>("teacher", async (req, t, p) => ok({ announcement: await patchAnnouncement(t.id, uuidParam(p.announcementId), await readJson(req)) }));`,
  "api/v1/teacher/activity": `import { ok, sessionRoute } from "@/server/api.ts";
import { listActivity } from "@/server/teacher.ts";

export const GET = sessionRoute<object>("teacher", async (req, t) => ok({ activity: await listActivity(t.id, Number(new URL(req.url).searchParams.get("limit") ?? 20)) }));`,

  // ── OAuth-lite (server-to-server endpoints; authorize is a page) ──
  "oauth/token": `import { NextResponse } from "next/server";
import { exchangeToken } from "@/server/oauth.ts";

export async function POST(req: Request) {
  const form = new URLSearchParams(await req.text().catch(() => ""));
  const result = await exchangeToken(form);
  const status = "error" in result ? (result.error === "invalid_client" ? 401 : 400) : 200;
  return NextResponse.json(result, { status, headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
}`,
  "oauth/revoke": `import { NextResponse } from "next/server";
import { revoke } from "@/server/oauth.ts";

export async function POST(req: Request) {
  await revoke(new URLSearchParams(await req.text().catch(() => "")));
  return NextResponse.json({ revoked: true }, { headers: { "Cache-Control": "no-store" } });
}`,
};

for (const [path, src] of Object.entries(routes)) {
  const file = `src/app/${path}/route.ts`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, src + "\n");
}
console.log(`wrote ${Object.keys(routes).length} route handlers`);
