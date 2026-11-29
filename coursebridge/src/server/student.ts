import "server-only";
import { ApiError } from "./api.ts";
import { ACCEPTED_MIME, MAX_UPLOAD_BYTES } from "./config.ts";
import { asService, asUser, asUserInTransaction, CommitOutcomeUnknown, lockSubmissionWrite, many, one, type Tx } from "./db.ts";
import { sha256 } from "./crypto.ts";
import { hitRateLimit } from "./auth.ts";
import { notifyKyu } from "./kyu-notify.ts";
import { isFileProblem, putPrivate, readPrivate, removePrivate, validateUpload } from "./files.ts";
import {
  MATERIAL_SELECT, SUBMISSION_SELECT, toAnnouncement, toAssignment, toCourse, toMaterial, toSubmission,
  type AnnouncementRow, type AssignmentRow, type ClassRow, type MaterialRow, type SubmissionRow,
} from "./contract.ts";

// All reads run as the student under RLS: only enrolled, active classes; only published work.

const activeCourses = async (tx: Tx) =>
  (await many<ClassRow>(tx, "select * from cb_classes where status = 'active' order by code")).map(toCourse);

export const listCourses = (sid: string) => asUser(sid, activeCourses);

export const readStudentOverview = (sid: string) =>
  asUser(sid, async (tx) => {
    const courses = await activeCourses(tx);
    const assignments = (await many<AssignmentRow>(
      tx,
      `select a.* from cb_assignments a join cb_classes c on c.id = a.class_id
       where c.status = 'active' and a.state = 'published'
       order by a.due_at, c.code`,
    )).map(toAssignment);
    const submissions = await studentSubmissions(tx, sid);
    return { courses, assignments, submissions };
  });

export async function getCourse(sid: string, courseId: string) {
  const row = await asUser(sid, (tx) => one<ClassRow>(tx, "select * from cb_classes where id = $1", [courseId]));
  if (!row) throw new ApiError("NOT_FOUND", "Class not found.");
  return toCourse(row);
}

export const readStudentClass = (sid: string, courseId: string) =>
  asUser(sid, async (tx) => {
    const row = await one<ClassRow>(tx, "select * from cb_classes where id = $1", [courseId]);
    if (!row) return null;
    const assignments = await classAssignments(tx, courseId);
    const materials = await classMaterials(tx, courseId);
    const announcements = await classAnnouncements(tx, courseId);
    const submissions = await studentSubmissions(tx, sid);
    return { course: toCourse(row), assignments, materials, announcements, submissions };
  });

async function requireCourse(tx: Tx, courseId: string) {
  if (!(await one(tx, "select 1 from cb_classes where id = $1", [courseId]))) throw new ApiError("NOT_FOUND", "Class not found.");
}

export const listAssignments = (sid: string, courseId: string) =>
  asUser(sid, async (tx) => {
    await requireCourse(tx, courseId);
    return classAssignments(tx, courseId);
  });

const classAssignments = async (tx: Tx, courseId: string) =>
  (await many<AssignmentRow>(tx, "select * from cb_assignments where class_id = $1 order by due_at", [courseId])).map(toAssignment);

export type Capability = {
  canSubmit: boolean;
  reason: "available" | "not_published" | "not_enrolled" | "already_turned_in" | "already_returned" | "unsupported";
  acceptedMimeTypes: string[];
  maxBytes: number;
};

export async function getAssignment(sid: string, assignmentId: string) {
  return asUser(sid, async (tx) => {
    const row = await one<AssignmentRow>(tx, "select * from cb_assignments where id = $1", [assignmentId]);
    if (!row) throw new ApiError("NOT_FOUND", "Assignment not found.");
    const sub = await one<{ status: string }>(tx, "select status from cb_submissions where assignment_id = $1 and student_id = $2", [assignmentId, sid]);
    const reason: Capability["reason"] =
      sub?.status === "returned" ? "already_returned" : sub?.status === "turned_in" ? "already_turned_in" : "available";
    const capability: Capability = {
      canSubmit: reason === "available",
      reason,
      acceptedMimeTypes: Object.values(ACCEPTED_MIME),
      maxBytes: MAX_UPLOAD_BYTES,
    };
    return { assignment: toAssignment(row), capability };
  });
}

const publishedMaterial = `(m.assignment_id is null or exists (
  select 1 from cb_assignments a
  where a.id = m.assignment_id and a.class_id = m.class_id and a.state = 'published'
))`;

export const listMaterials = (sid: string, courseId: string) =>
  asUser(sid, async (tx) => {
    await requireCourse(tx, courseId);
    return classMaterials(tx, courseId);
  });

const classMaterials = async (tx: Tx, courseId: string) =>
  (await many<MaterialRow>(tx, `${MATERIAL_SELECT} where m.class_id = $1 and m.deleted_at is null and ${publishedMaterial} order by m.created_at`, [courseId])).map(toMaterial);

export async function materialContent(sid: string, materialId: string) {
  const row = await asUser(sid, (tx) =>
    one<{ storage_path: string | null; link_url: string | null; mime_type: string; file_name: string | null; sha256: string | null; version: number }>(
      tx,
      `select v.storage_path, v.link_url, v.mime_type, v.file_name, v.sha256, v.version
         from cb_materials m join cb_material_versions v on v.material_id = m.id and v.version = m.current_version
        where m.id = $1 and m.deleted_at is null and ${publishedMaterial}`,
      [materialId],
    ),
  );
  if (!row) throw new ApiError("NOT_FOUND", "Material not found.");
  if (row.link_url) return { kind: "link" as const, url: row.link_url };
  if (!row.storage_path) throw new ApiError("NOT_FOUND", "This material has no file.");
  return { kind: "file" as const, bytes: await readPrivate(row.storage_path, row.sha256), mimeType: row.mime_type, fileName: row.file_name ?? "material", sha256: row.sha256, version: row.version };
}

export const listAnnouncements = (sid: string, courseId: string) =>
  asUser(sid, async (tx) => {
    await requireCourse(tx, courseId);
    return classAnnouncements(tx, courseId);
  });

const classAnnouncements = async (tx: Tx, courseId: string) =>
  (await many<AnnouncementRow>(tx, "select * from cb_announcements where class_id = $1 order by published_at desc", [courseId])).map(toAnnouncement);

async function studentSubmissions(tx: Tx, sid: string, assignmentId?: string) {
  return (await many<SubmissionRow>(
    tx,
    `${SUBMISSION_SELECT} where s.student_id = $1 and a.state = 'published' ${assignmentId ? "and s.assignment_id = $2" : ""} order by s.updated_at desc`,
    assignmentId ? [sid, assignmentId] : [sid],
  )).map(toSubmission);
}

export const listSubmissions = (sid: string, assignmentId?: string) =>
  asUser(sid, (tx) => studentSubmissions(tx, sid, assignmentId));

export async function getSubmission(sid: string, submissionId: string) {
  const row = await asUser(sid, (tx) => one<SubmissionRow>(tx, `${SUBMISSION_SELECT} where s.id = $1 and s.student_id = $2`, [submissionId, sid]));
  if (!row) throw new ApiError("NOT_FOUND", "Submission not found.");
  return toSubmission(row);
}

/** Distinguishes not-enrolled from not-visible without leaking drafts or other classes' work. */
async function explainInvisible(tx: Tx, sid: string, assignmentId: string): Promise<never> {
  const info = await one<{ state: string; enrolled: boolean }>(
    tx,
    "select * from cb_assignment_access($1, $2)",
    [assignmentId, sid],
  );
  if (info?.state === "published" && !info.enrolled) throw new ApiError("NOT_ENROLLED", "You are not enrolled in this class.");
  if (info?.enrolled) throw new ApiError("NOT_PUBLISHED", "This assignment is not available.");
  throw new ApiError("NOT_FOUND", "Assignment not found.");
}

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{16,128}$/;

export type SubmissionResult = { status: number; body: { submission: ReturnType<typeof toSubmission> } };

/**
 * Idempotent simulated turn-in. Same key + same request replays the stored response; same key + different
 * request is rejected. Remove the upload on rollback; keep it if the commit outcome is unknown.
 */
export async function createSubmission(sid: string, idempotencyKey: string | null, form: FormData | null): Promise<SubmissionResult> {
  if (!idempotencyKey || !IDEMPOTENCY_KEY.test(idempotencyKey)) {
    throw new ApiError("VALIDATION_FAILED", "Send an Idempotency-Key header of 16-128 URL-safe characters.");
  }
  if (!form) throw new ApiError("VALIDATION_FAILED", "Send multipart form data with assignmentId and file.");
  const assignmentId = String(form.get("assignmentId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(assignmentId)) throw new ApiError("VALIDATION_FAILED", "assignmentId is required.", { assignmentId: "Required" });

  const file = await validateUpload(form.get("file"));
  if (isFileProblem(file)) throw new ApiError(file.code, file.message);
  const requestHash = sha256(`${assignmentId}:${file.sha256}:${file.sizeBytes}:${file.fileName}`);

  let storagePath: string | undefined;
  try {
    // Keep the retry receipt in the same transaction while leaving its table service-only.
    return await asService(async (tx) => {
      await lockSubmissionWrite(tx, sid, assignmentId, idempotencyKey);
      const prior = await one<{ request_hash: string; status: number | null; response: SubmissionResult["body"] | null }>(
        tx, "select request_hash, status, response from cb_idempotency where student_id = $1 and key = $2", [sid, idempotencyKey],
      );
      if (prior) {
        if (prior.request_hash !== requestHash) throw new ApiError("IDEMPOTENCY_CONFLICT", "This Idempotency-Key was used for a different request.");
        if (prior.response && prior.status) return { status: prior.status, body: prior.response };
      }

      const result = await asUserInTransaction(tx, sid, async (tx) => {
        if (!await one(tx, "select 1 from cb_assignments where id = $1", [assignmentId])) return null;
        const existing = await one<{ id: string; status: string }>(
          tx, "select id, status from cb_submissions where assignment_id = $1 and student_id = $2 for update", [assignmentId, sid],
        );
        if (existing?.status === "turned_in") {
          // A replay whose first attempt committed but whose response was lost: recover the stored outcome.
          const same = await one(tx, "select 1 from cb_submission_files where submission_id = $1 and sha256 = $2", [existing.id, file.sha256]);
          if (same && prior) {
            const row = await one<SubmissionRow>(tx, `${SUBMISSION_SELECT} where s.id = $1`, [existing.id]);
            return { status: 201, body: { submission: toSubmission(row!) } };
          }
          throw new ApiError("ALREADY_TURNED_IN", "This assignment is already turned in. Undo the turn-in first.");
        }
        if (existing?.status === "returned") throw new ApiError("ALREADY_RETURNED", "This work was returned by the teacher.");
        storagePath = await putPrivate("submissions", file.bytes);
        const sub = existing
          ? await one<{ id: string }>(
              tx, "update cb_submissions set status = 'turned_in', submitted_at = now(), returned_at = null, version = version + 1, updated_at = now() where id = $1 returning id", [existing.id])
          : await one<{ id: string }>(
              tx, "insert into cb_submissions (assignment_id, student_id, status, submitted_at) values ($1, $2, 'turned_in', now()) returning id", [assignmentId, sid]);
        await tx.query("delete from cb_submission_files where submission_id = $1", [sub!.id]);
        await tx.query(
          "insert into cb_submission_files (submission_id, file_name, mime_type, size_bytes, sha256, storage_path) values ($1, $2, $3, $4, $5, $6)",
          [sub!.id, file.fileName, file.mimeType, file.sizeBytes, file.sha256, storagePath],
        );
        await tx.query(
          `insert into cb_activity (class_id, actor_id, kind, text)
           select a.class_id, $2, 'turned_in', p.display_name || ' turned in ' || a.title from cb_assignments a, cb_people p where a.id = $1 and p.id = $2`,
          [assignmentId, sid],
        );
        const row = await one<SubmissionRow>(tx, `${SUBMISSION_SELECT} where s.id = $1`, [sub!.id]);
        notifyKyu({ studentId: sid });
        return { status: 201, body: { submission: toSubmission(row!) } };
      });
      if (!result) return explainInvisible(tx, sid, assignmentId);

      await tx.query(
        `insert into cb_idempotency (key, student_id, request_hash, status, response) values ($1, $2, $3, $4, $5)
         on conflict (student_id, key) do update set status = excluded.status, response = excluded.response`,
        [idempotencyKey, sid, requestHash, result.status, JSON.stringify(result.body)],
      );
      return result;
    });
  } catch (err) {
    if (storagePath && !(err instanceof CommitOutcomeUnknown)) await removePrivate(storagePath).catch(() => console.error("CourseBridge submission object cleanup failed"));
    throw err;
  }
}

export async function unsubmit(sid: string, submissionId: string) {
  const paths = await asUser(sid, async (tx) => {
    const sub = await one<{ status: string }>(tx, "select status from cb_submissions where id = $1 and student_id = $2 for update", [submissionId, sid]);
    if (!sub) throw new ApiError("NOT_FOUND", "Submission not found.");
    if (sub.status === "returned") throw new ApiError("ALREADY_RETURNED", "Returned work cannot be undone.");
    if (sub.status !== "turned_in") throw new ApiError("VALIDATION_FAILED", "Only turned-in work can be undone.", undefined, 409);
    const files = await many<{ storage_path: string }>(tx, "delete from cb_submission_files where submission_id = $1 returning storage_path", [submissionId]);
    await tx.query("update cb_submissions set status = 'assigned', submitted_at = null, version = version + 1, updated_at = now() where id = $1", [submissionId]);
    return files.map((f) => f.storage_path);
  });
  await Promise.all(paths.map(removePrivate));
  notifyKyu({ studentId: sid });
  return getSubmission(sid, submissionId);
}

const JOIN_LIMIT = 20;

/** Enrolls the student by class code. Re-joining is a no-op that reports `alreadyEnrolled`, so retries never duplicate membership. */
export async function joinClass(sid: string, joinCode: string) {
  if (!/^[A-Z2-9]{6}$/.test(joinCode)) throw new ApiError("VALIDATION_FAILED", "Class codes are 6 letters or numbers.", { joinCode: "Invalid" });
  if (await hitRateLimit(`join:student:${sid}`, JOIN_LIMIT)) throw new ApiError("RATE_LIMITED", "Too many class code attempts. Wait a few minutes and try again.");
  return asUser(sid, async (tx) => {
    const before = await one<{ status: string }>(
      tx,
      `select e.status from cb_enrollments e join cb_classes c on c.id = e.class_id
        where c.join_code = $1 and c.status = 'active' and e.student_id = $2`,
      [joinCode, sid],
    );
    const r = await one<{ id: string | null }>(tx, "select cb_join_class($1) as id", [joinCode]);
    if (!r?.id) throw new ApiError("NOT_FOUND", "No active class uses that code. Check it with your instructor.");
    const row = await one<ClassRow>(tx, "select * from cb_classes where id = $1", [r.id]);
    notifyKyu({ studentId: sid });
    return { course: toCourse(row!), alreadyEnrolled: before?.status === "active" };
  });
}
