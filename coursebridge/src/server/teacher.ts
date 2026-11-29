import "server-only";
import { ApiError } from "./api.ts";
import { asUser, CommitOutcomeUnknown, many, one, type Tx } from "./db.ts";
import { joinCode } from "./crypto.ts";
import { isFileProblem, putPrivate, readPrivate, removePrivate, validateUpload } from "./files.ts";
import {
  MATERIAL_SELECT, SUBMISSION_SELECT, toAnnouncement, toMaterial, toSubmission, toTeacherAssignment, toTeacherCourse,
  type AnnouncementRow, type AssignmentRow, type ClassRow, type MaterialRow, type SubmissionRow,
} from "./contract.ts";
import { notifyKyu } from "./kyu-notify.ts";

const COURSE_SELECT = `select c.*, (select count(*)::int from cb_enrollments e where e.class_id = c.id and e.status = 'active') as enrollment_count from cb_classes c`;
const ASSIGNMENT_SELECT = `
  select a.*,
         (select count(*)::int from cb_submissions s where s.assignment_id = a.id and s.status in ('turned_in','returned')) as turned_in_count,
         (select count(*)::int from cb_enrollments e where e.class_id = a.class_id and e.status = 'active') as enrolled_count
    from cb_assignments a`;

function str(v: unknown, field: string, { min = 1, max = 200, optional = false } = {}): string {
  if (v === undefined || v === null || v === "") {
    if (optional) return "";
    throw new ApiError("VALIDATION_FAILED", `${field} is required.`, { [field]: "Required" });
  }
  if (typeof v !== "string") throw new ApiError("VALIDATION_FAILED", `${field} must be text.`, { [field]: "Invalid" });
  const t = v.trim();
  if (t.length < min || t.length > max) throw new ApiError("VALIDATION_FAILED", `${field} must be ${min}-${max} characters.`, { [field]: "Length" });
  return t;
}

function dueAt(v: unknown): string {
  const d = typeof v === "string" ? new Date(v) : null;
  if (!d || Number.isNaN(d.getTime())) throw new ApiError("VALIDATION_FAILED", "dueAt must be an ISO date-time.", { dueAt: "Invalid" });
  return d.toISOString();
}

function maxPoints(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1000) throw new ApiError("VALIDATION_FAILED", "maxPoints must be 0-1000.", { maxPoints: "Invalid" });
  return n;
}

async function activity(tx: Tx, tid: string, classId: string, kind: string, text: string) {
  await tx.query("insert into cb_activity (class_id, actor_id, kind, text) values ($1, $2, $3, $4)", [classId, tid, kind, text]);
  notifyKyu({ classId });
}

async function ownedClass(tx: Tx, classId: string): Promise<ClassRow> {
  const row = await one<ClassRow>(tx, `${COURSE_SELECT} where c.id = $1`, [classId]);
  if (!row) throw new ApiError("NOT_FOUND", "Class not found.");
  return row;
}

// ── Classes ─────────────────────────────────────────────────────────────────

export const listCourses = (tid: string, status?: string) =>
  asUser(tid, async (tx) =>
    (await many<ClassRow>(tx, `${COURSE_SELECT} ${status ? "where c.status = $1" : ""} order by c.status, c.code`, status ? [status] : [])).map(toTeacherCourse),
  );

async function teacherCourse(tx: Tx, classId: string) {
  const course = toTeacherCourse(await ownedClass(tx, classId));
  const enrollments = await many<{ id: string; display_name: string; status: string; joined_at: string }>(
    tx,
    `select p.id, p.display_name, e.status, e.joined_at from cb_enrollments e join cb_people p on p.id = e.student_id
      where e.class_id = $1 order by p.display_name`,
    [classId],
  );
  return {
    course,
    enrollments: enrollments.map((e) => ({ student: { id: e.id, displayName: e.display_name }, status: e.status, joinedAt: new Date(e.joined_at).toISOString() })),
  };
}

export const getCourse = (tid: string, classId: string) =>
  asUser(tid, (tx) => teacherCourse(tx, classId));

export const readTeacherClass = (tid: string, classId: string) =>
  asUser(tid, async (tx) => {
    const workspace = await teacherCourse(tx, classId);
    const assignments = await teacherAssignments(tx, { courseId: classId });
    const materials = await classMaterials(tx, classId);
    const announcements = await classAnnouncements(tx, classId);
    return { ...workspace, assignments, materials, announcements };
  });

function courseInput(body: Record<string, unknown>) {
  const code = str(body.code, "code", { min: 2, max: 12 }).toUpperCase();
  if (!/^[A-Z0-9-]{2,12}$/.test(code)) throw new ApiError("VALIDATION_FAILED", "Codes use A-Z, 0-9 and dashes.", { code: "Invalid" });
  return {
    title: str(body.title, "title"),
    code,
    section: str(body.section, "section", { max: 60 }),
    description: str(body.description, "description", { max: 2000, optional: true, min: 0 }),
  };
}

export async function createCourse(tid: string, body: Record<string, unknown>) {
  const input = courseInput(body);
  return asUser(tid, async (tx) => {
    if (await one(tx, "select 1 from cb_classes where code = $1", [input.code])) throw new ApiError("CODE_TAKEN", "That class code is already used.", { code: "Taken" });
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = joinCode();
      const row = await one<{ id: string }>(
        tx,
        `insert into cb_classes (title, code, section, description, join_code, owner_id) values ($1, $2, $3, $4, $5, $6)
         on conflict (join_code) do nothing returning id`,
        [input.title, input.code, input.section, input.description, code, tid],
      );
      if (row) {
        await activity(tx, tid, row.id, "class", `Created class ${input.code}`);
        return toTeacherCourse(await ownedClass(tx, row.id));
      }
    }
    throw new ApiError("UNAVAILABLE", "Could not allocate a join code.");
  });
}

export async function patchCourse(tid: string, classId: string, body: Record<string, unknown>) {
  return asUser(tid, async (tx) => {
    const current = await ownedClass(tx, classId);
    const input = courseInput({ title: current.title, code: current.code, section: current.section, description: current.description, ...body });
    const status = body.status === undefined ? current.status : body.status;
    if (status !== "active" && status !== "archived") throw new ApiError("VALIDATION_FAILED", "status must be active or archived.");
    if (input.code !== current.code && (await one(tx, "select 1 from cb_classes where code = $1 and id <> $2", [input.code, classId]))) {
      throw new ApiError("CODE_TAKEN", "That class code is already used.", { code: "Taken" });
    }
    await tx.query(
      "update cb_classes set title = $2, code = $3, section = $4, description = $5, status = $6, updated_at = now() where id = $1",
      [classId, input.title, input.code, input.section, input.description, status],
    );
    if (status !== current.status) await activity(tx, tid, classId, "class", `${status === "archived" ? "Archived" : "Restored"} class ${input.code}`);
    return toTeacherCourse(await ownedClass(tx, classId));
  });
}

export const regenerateJoinCode = (tid: string, classId: string) =>
  asUser(tid, async (tx) => {
    await ownedClass(tx, classId);
    for (let attempt = 0; attempt < 5; attempt++) {
      const updated = await one(tx, "update cb_classes set join_code = $2, updated_at = now() where id = $1 and not exists (select 1 from cb_classes where join_code = $2) returning id", [classId, joinCode()]);
      if (updated) return toTeacherCourse(await ownedClass(tx, classId));
    }
    throw new ApiError("UNAVAILABLE", "Could not allocate a join code.");
  });

// ── Assignments ─────────────────────────────────────────────────────────────

type AssignmentFilter = { courseId?: string; state?: string };

async function teacherAssignments(tx: Tx, filter: AssignmentFilter) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter.courseId) where.push(`a.class_id = $${params.push(filter.courseId)}`);
  if (filter.state) where.push(`a.state = $${params.push(filter.state)}`);
  return (await many<AssignmentRow>(tx, `${ASSIGNMENT_SELECT} ${where.length ? "where " + where.join(" and ") : ""} order by a.due_at`, params)).map(toTeacherAssignment);
}

export const listAssignments = (tid: string, filter: AssignmentFilter) =>
  asUser(tid, (tx) => teacherAssignments(tx, filter));

async function ownedAssignment(tx: Tx, id: string, lock = false): Promise<AssignmentRow> {
  const row = await one<AssignmentRow>(tx, `${ASSIGNMENT_SELECT} where a.id = $1${lock ? " for update of a" : ""}`, [id]);
  if (!row) throw new ApiError("NOT_FOUND", "Assignment not found.");
  return row;
}

export const getAssignment = (tid: string, id: string) => asUser(tid, async (tx) => toTeacherAssignment(await ownedAssignment(tx, id)));

function assignmentInput(body: Record<string, unknown>) {
  const refs = body.attachmentRefs === undefined ? [] : body.attachmentRefs;
  if (!Array.isArray(refs) || refs.length > 20 || refs.some((r) => typeof r !== "string" || r.length > 200)) {
    throw new ApiError("VALIDATION_FAILED", "attachmentRefs must be up to 20 strings.", { attachmentRefs: "Invalid" });
  }
  return {
    title: str(body.title, "title", { max: 300 }),
    description: str(body.description, "description", { max: 10000, optional: true, min: 0 }),
    dueAt: dueAt(body.dueAt),
    maxPoints: maxPoints(body.maxPoints),
    attachmentRefs: refs as string[],
  };
}

export async function createAssignment(tid: string, body: Record<string, unknown>) {
  const input = assignmentInput(body);
  const classId = String(body.courseId ?? "");
  const publish = body.publish === true;
  if (publish && new Date(input.dueAt) <= new Date()) throw new ApiError("VALIDATION_FAILED", "Publishing needs a future due date.", { dueAt: "Past" });
  return asUser(tid, async (tx) => {
    const cls = await ownedClass(tx, classId);
    const row = await one<{ id: string }>(
      tx,
      `insert into cb_assignments (class_id, title, description, due_at, state, max_points, attachment_refs, updated_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
      [classId, input.title, input.description, input.dueAt, publish ? "published" : "draft", input.maxPoints, input.attachmentRefs, tid],
    );
    await activity(tx, tid, classId, publish ? "published" : "draft", `${publish ? "Published" : "Drafted"} ${input.title} in ${cls.code}`);
    return toTeacherAssignment(await ownedAssignment(tx, row!.id));
  });
}

/** In-place edit: the same record, version + 1. If-Match must equal the current version. */
export async function patchAssignment(tid: string, id: string, ifMatch: string | null, body: Record<string, unknown>) {
  const expected = Number((ifMatch ?? "").replace(/"/g, ""));
  if (!Number.isInteger(expected) || expected < 1) throw new ApiError("VALIDATION_FAILED", "Send If-Match with the version you edited.", undefined, 428);
  return asUser(tid, async (tx) => {
    const current = await ownedAssignment(tx, id, true);
    if (current.version !== expected) throw new ApiError("VERSION_CONFLICT", `This assignment changed (now version ${current.version}). Reload and try again.`);
    const input = assignmentInput({
      title: current.title, description: current.description, dueAt: new Date(current.due_at).toISOString(), maxPoints: current.max_points,
      attachmentRefs: current.attachment_refs, ...body,
    });
    if (current.state === "published" && new Date(input.dueAt) <= new Date()) {
      throw new ApiError("VALIDATION_FAILED", "Published work needs a future due date.", { dueAt: "Past" });
    }
    await tx.query(
      `update cb_assignments set title = $2, description = $3, due_at = $4, max_points = $5, attachment_refs = $6,
              version = version + 1, updated_at = now(), updated_by = $7 where id = $1`,
      [id, input.title, input.description, input.dueAt, input.maxPoints, input.attachmentRefs, tid],
    );
    const changedDue = new Date(current.due_at).getTime() !== new Date(input.dueAt).getTime();
    await activity(tx, tid, current.class_id, changedDue ? "deadline" : "published", `${changedDue ? "Moved the deadline of" : "Edited"} ${input.title}`);
    return toTeacherAssignment(await ownedAssignment(tx, id));
  });
}

export async function transitionAssignment(tid: string, id: string, transition: string) {
  const target = { publish: "published", archive: "archived", restore: "draft" }[transition];
  if (!target) throw new ApiError("NOT_FOUND", "Unknown transition.");
  return asUser(tid, async (tx) => {
    const current = await ownedAssignment(tx, id, true);
    if (current.state === target) throw new ApiError("VALIDATION_FAILED", `Already ${target}.`, undefined, 409);
    if (target === "published" && new Date(current.due_at) <= new Date()) {
      throw new ApiError("VALIDATION_FAILED", "Publishing needs a future due date.", { dueAt: "Past" }, 422);
    }
    await tx.query("update cb_assignments set state = $2, version = version + 1, updated_at = now(), updated_by = $3 where id = $1", [id, target, tid]);
    await activity(tx, tid, current.class_id, target === "published" ? "published" : "class", `${transition[0].toUpperCase()}${transition.slice(1)}d ${current.title}`.replace("Publishd", "Published"));
    return toTeacherAssignment(await ownedAssignment(tx, id));
  });
}

export const submissionRoster = (tid: string, assignmentId: string) =>
  asUser(tid, async (tx) => {
    const asg = await ownedAssignment(tx, assignmentId);
    const people = await many<{ id: string; display_name: string }>(
      tx, `select p.id, p.display_name from cb_enrollments e join cb_people p on p.id = e.student_id where e.class_id = $1 and e.status = 'active' order by p.display_name`, [asg.class_id],
    );
    const subs = await many<SubmissionRow>(tx, `${SUBMISSION_SELECT} where s.assignment_id = $1`, [assignmentId]);
    const byStudent = new Map(subs.map((s) => [s.student_id, toSubmission(s)]));
    const pastDue = new Date(asg.due_at) < new Date();
    return people.map((p) => {
      const submission = byStudent.get(p.id) ?? null;
      const status = submission && submission.status !== "assigned" ? submission.status : pastDue ? "missing" : "assigned";
      return { student: { id: p.id, displayName: p.display_name }, status, submission };
    });
  });

export async function returnSubmission(tid: string, submissionId: string, body: Record<string, unknown>) {
  const score = body.grade;
  const withGrade = score !== undefined;
  if (withGrade && (typeof score !== "number" || !Number.isFinite(score) ||
    score < 0 || score > 10000 || Number(score.toFixed(2)) !== score ||
    !Number.isInteger(body.submissionVersion) || Number(body.submissionVersion) < 1)) {
    throw new ApiError("VALIDATION_FAILED", "Use a valid score with up to two decimal places.", { grade: "Invalid grade" }, 422);
  }
  const feedback = str(body.feedback, "feedback", { max: 4000, optional: withGrade });
  return asUser(tid, async (tx) => {
    const sub = await one<Pick<SubmissionRow, "status" | "version"> & { title: string; class_id: string; max_points: number | null }>(
      tx, `select s.status, s.version, a.title, a.class_id, a.max_points
        from cb_submissions s join cb_assignments a on a.id = s.assignment_id
        where s.id = $1 and cb_owns_class(a.class_id) for update of s for share of a`, [submissionId],
    );
    if (!sub) throw new ApiError("NOT_FOUND", "Submission not found.");
    if (sub.status === "returned") {
      if (withGrade && body.submissionVersion === sub.version - 1) {
        const saved = await one<SubmissionRow>(tx, `${SUBMISSION_SELECT} where s.id = $1`, [submissionId]);
        const committed = saved && toSubmission(saved);
        if (committed?.grade?.score === score && (committed?.feedback?.text ?? "") === feedback) return committed;
      }
      throw new ApiError("ALREADY_RETURNED", "Already returned.");
    }
    if (withGrade && body.submissionVersion !== sub.version) {
      throw new ApiError("VALIDATION_FAILED", "The submission changed. Reopen it before sending the grade.", undefined, 409);
    }
    if (typeof score === "number" && (sub.max_points === null || score > sub.max_points)) {
      throw new ApiError("VALIDATION_FAILED", "The score must be within the assignment maximum.", { grade: "Out of range" }, 422);
    }
    if (sub.status !== "turned_in") throw new ApiError("VALIDATION_FAILED", "Only turned-in work can be returned.", undefined, 409);
    await tx.query(
      `update cb_submissions set status = 'returned', returned_at = now(), feedback = case when $2::text = '' then null else jsonb_build_object('text', $2::text, 'author_id', $3::text, 'at', now()) end,
              version = version + 1, updated_at = now() where id = $1`,
      [submissionId, feedback, tid],
    );
    if (typeof score === "number") {
      await tx.query(
        "insert into cb_submission_grades (submission_id, teacher_id, score, max_points) values ($1,$2,$3,$4)",
        [submissionId, tid, score, sub.max_points],
      );
    }
    await activity(tx, tid, sub.class_id, "returned", withGrade ? `Graded ${sub.title}` : `Returned ${sub.title} with feedback`);
    return toSubmission((await one<SubmissionRow>(tx, `${SUBMISSION_SELECT} where s.id = $1`, [submissionId]))!);
  });
}

export const submissionFile = (tid: string, submissionId: string) =>
  asUser(tid, async (tx) => {
    const f = await one<{ storage_path: string; file_name: string; mime_type: string; sha256: string }>(
      tx, "select storage_path, file_name, mime_type, sha256 from cb_submission_files where submission_id = $1 order by created_at desc limit 1", [submissionId],
    );
    if (!f) throw new ApiError("NOT_FOUND", "No file.");
    return { bytes: await readPrivate(f.storage_path, f.sha256), fileName: f.file_name, mimeType: f.mime_type, sha256: f.sha256 };
  });

// ── Materials ───────────────────────────────────────────────────────────────

export const listMaterials = (tid: string, classId: string) =>
  asUser(tid, async (tx) => {
    await ownedClass(tx, classId);
    return classMaterials(tx, classId);
  });

const classMaterials = async (tx: Tx, classId: string) =>
  (await many<MaterialRow>(tx, `${MATERIAL_SELECT} where m.class_id = $1 and m.deleted_at is null order by m.created_at`, [classId])).map(toMaterial);

const CATEGORIES = ["pdf", "docx", "pptx", "syllabus", "link"];

async function addVersion(tx: Tx, materialId: string, version: number, src: { link?: string; file?: { mimeType: string; fileName: string; sizeBytes: number; sha256: string; storagePath: string } }) {
  if (src.link) {
    await tx.query(
      "insert into cb_material_versions (material_id, version, mime_type, source_reference, link_url) values ($1, $2, 'text/uri-list', $3, $3)",
      [materialId, version, src.link],
    );
  } else if (src.file) {
    await tx.query(
      `insert into cb_material_versions (material_id, version, mime_type, file_name, size_bytes, sha256, storage_path, source_reference)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [materialId, version, src.file.mimeType, src.file.fileName, src.file.sizeBytes, src.file.sha256, src.file.storagePath, `cb://materials/${materialId}/v${version}`],
    );
  }
}

function httpsLink(v: unknown): string {
  const raw = str(v, "url", { max: 2000 });
  let u: URL;
  try { u = new URL(raw); } catch { throw new ApiError("VALIDATION_FAILED", "Enter a valid https link.", { url: "Invalid" }); }
  if (u.protocol !== "https:") throw new ApiError("VALIDATION_FAILED", "Links must use https.", { url: "Invalid" });
  return u.toString();
}

/** Multipart (file) or JSON (link). Files are validated like submissions and stored privately. */
export async function createMaterial(tid: string, req: Request) {
  const isJson = (req.headers.get("content-type") ?? "").includes("application/json");
  const body: Record<string, unknown> = isJson ? await req.json().catch(() => ({})) : Object.fromEntries((await req.formData().catch(() => new FormData())).entries());
  const classId = String(body.courseId ?? "");
  const title = str(body.title, "title");
  const category = String(body.category ?? "");
  if (!CATEGORIES.includes(category)) throw new ApiError("VALIDATION_FAILED", "Choose a category.", { category: "Invalid" });
  const assignmentId = body.assignmentId ? String(body.assignmentId) : null;
  let link: string | undefined;
  let stored: { mimeType: string; fileName: string; sizeBytes: number; sha256: string; storagePath: string } | undefined;
  if (category === "link") link = httpsLink(body.url);
  else {
    const file = await validateUpload(body.file);
    if (isFileProblem(file)) throw new ApiError(file.code, file.message);
    stored = { mimeType: file.mimeType, fileName: file.fileName, sizeBytes: file.sizeBytes, sha256: file.sha256, storagePath: await putPrivate("materials", file.bytes) };
  }
  try {
    return await asUser(tid, async (tx) => {
      await ownedClass(tx, classId);
      if (assignmentId && !(await one(tx, "select 1 from cb_assignments where id = $1 and class_id = $2", [assignmentId, classId]))) {
        throw new ApiError("VALIDATION_FAILED", "That assignment is not in this class.", { assignmentId: "Invalid" });
      }
      const m = await one<{ id: string }>(
        tx, "insert into cb_materials (class_id, assignment_id, title, category, description) values ($1, $2, $3, $4, $5) returning id",
        [classId, assignmentId, title, category, str(body.description, "description", { max: 2000, optional: true, min: 0 })],
      );
      await addVersion(tx, m!.id, 1, { link, file: stored });
      await activity(tx, tid, classId, "material", `Added material ${title}`);
      return toMaterial((await one<MaterialRow>(tx, `${MATERIAL_SELECT} where m.id = $1`, [m!.id]))!);
    });
  } catch (err) {
    if (stored && !(err instanceof CommitOutcomeUnknown)) await removePrivate(stored.storagePath).catch(() => console.error("CourseBridge material object cleanup failed"));
    throw err;
  }
}

/** Metadata edit; a new file or link appends a version (stable id, history retained). */
export async function patchMaterial(tid: string, materialId: string, req: Request) {
  const isJson = (req.headers.get("content-type") ?? "").includes("application/json");
  const body: Record<string, unknown> = isJson ? await req.json().catch(() => ({})) : Object.fromEntries((await req.formData().catch(() => new FormData())).entries());
  let stored: { mimeType: string; fileName: string; sizeBytes: number; sha256: string; storagePath: string } | undefined;
  if (body.file instanceof File) {
    const file = await validateUpload(body.file);
    if (isFileProblem(file)) throw new ApiError(file.code, file.message);
    stored = { mimeType: file.mimeType, fileName: file.fileName, sizeBytes: file.sizeBytes, sha256: file.sha256, storagePath: await putPrivate("materials", file.bytes) };
  }
  try {
    return await asUser(tid, async (tx) => {
      const cur = await one<MaterialRow>(tx, `${MATERIAL_SELECT} where m.id = $1 and m.deleted_at is null for update of m`, [materialId]);
      if (!cur) throw new ApiError("NOT_FOUND", "Material not found.");
      const title = body.title === undefined ? cur.title : str(body.title, "title");
      const description = body.description === undefined ? cur.description : str(body.description, "description", { max: 2000, optional: true, min: 0 });
      const link = cur.category === "link" && body.url !== undefined ? httpsLink(body.url) : undefined;
      const newVersion = stored || link ? cur.current_version + 1 : cur.current_version;
      if (stored || link) await addVersion(tx, materialId, newVersion, { link, file: stored });
      await tx.query("update cb_materials set title = $2, description = $3, current_version = $4, updated_at = now() where id = $1", [materialId, title, description, newVersion]);
      if (newVersion !== cur.current_version) await activity(tx, tid, cur.class_id, "material", `Updated ${title} to version ${newVersion}`);
      return toMaterial((await one<MaterialRow>(tx, `${MATERIAL_SELECT} where m.id = $1`, [materialId]))!);
    });
  } catch (err) {
    if (stored && !(err instanceof CommitOutcomeUnknown)) await removePrivate(stored.storagePath).catch(() => console.error("CourseBridge material object cleanup failed"));
    throw err;
  }
}

export const deleteMaterial = (tid: string, materialId: string) =>
  asUser(tid, async (tx) => {
    const cur = await one<{ class_id: string; title: string }>(tx, "update cb_materials set deleted_at = now(), updated_at = now() where id = $1 and deleted_at is null returning class_id, title", [materialId]);
    if (!cur) throw new ApiError("NOT_FOUND", "Material not found.");
    await activity(tx, tid, cur.class_id, "material", `Removed material ${cur.title}`);
  });

export const materialFile = (tid: string, materialId: string) =>
  asUser(tid, async (tx) => {
    const v = await one<{ storage_path: string | null; link_url: string | null; file_name: string | null; mime_type: string; sha256: string | null }>(
      tx,
      `select v.storage_path, v.link_url, v.file_name, v.mime_type, v.sha256 from cb_materials m
         join cb_material_versions v on v.material_id = m.id and v.version = m.current_version where m.id = $1 and m.deleted_at is null`,
      [materialId],
    );
    if (!v) throw new ApiError("NOT_FOUND", "Material not found.");
    if (v.link_url) return { kind: "link" as const, url: v.link_url };
    return { kind: "file" as const, bytes: await readPrivate(v.storage_path!, v.sha256), fileName: v.file_name ?? "material", mimeType: v.mime_type, sha256: v.sha256 };
  });

// ── Announcements & activity ────────────────────────────────────────────────

export const listAnnouncements = (tid: string, classId: string) =>
  asUser(tid, async (tx) => {
    await ownedClass(tx, classId);
    return classAnnouncements(tx, classId);
  });

const classAnnouncements = async (tx: Tx, classId: string) =>
  (await many<AnnouncementRow>(tx, "select * from cb_announcements where class_id = $1 order by published_at desc", [classId])).map(toAnnouncement);

export async function createAnnouncement(tid: string, body: Record<string, unknown>) {
  const title = str(body.title, "title");
  const text = str(body.body, "body", { max: 4000 });
  return asUser(tid, async (tx) => {
    const cls = await ownedClass(tx, String(body.courseId ?? ""));
    const row = await one<AnnouncementRow>(tx, "insert into cb_announcements (class_id, title, body) values ($1, $2, $3) returning *", [cls.id, title, text]);
    await activity(tx, tid, cls.id, "announcement", `Posted "${title}" to ${cls.code}`);
    return toAnnouncement(row!);
  });
}

export async function patchAnnouncement(tid: string, id: string, body: Record<string, unknown>) {
  return asUser(tid, async (tx) => {
    const cur = await one<AnnouncementRow>(tx, "select * from cb_announcements where id = $1", [id]);
    if (!cur) throw new ApiError("NOT_FOUND", "Announcement not found.");
    const title = body.title === undefined ? cur.title : str(body.title, "title");
    const text = body.body === undefined ? cur.body : str(body.body, "body", { max: 4000 });
    const row = await one<AnnouncementRow>(tx, "update cb_announcements set title = $2, body = $3, updated_at = now() where id = $1 returning *", [id, title, text]);
    notifyKyu({ classId: cur.class_id });
    return toAnnouncement(row!);
  });
}

export const listActivity = (tid: string, limit = 20) =>
  asUser(tid, async (tx) =>
    (await many<{ id: string; class_id: string; kind: string; text: string; created_at: string }>(
      tx, "select * from cb_activity order by created_at desc limit $1", [Math.min(Math.max(limit, 1), 50)],
    )).map((a) => ({ id: a.id, courseId: a.class_id, kind: a.kind, text: a.text, createdAt: new Date(a.created_at).toISOString() })),
  );

export const overviewStats = (tid: string) =>
  asUser(tid, async (tx) =>
    one<{ active_classes: number; published: number; due_week: number; awaiting: number; returned: number }>(
      tx,
      `select (select count(*)::int from cb_classes where status = 'active') active_classes,
              (select count(*)::int from cb_assignments where state = 'published') published,
              (select count(*)::int from cb_assignments where state = 'published' and due_at between now() and now() + interval '7 days') due_week,
              (select count(*)::int from cb_submissions where status = 'turned_in') awaiting,
              (select count(*)::int from cb_submissions where status = 'returned') returned`,
    ),
  );
