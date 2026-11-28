import "server-only";
import { publicUrl } from "./config.ts";

const iso = (v: string | Date | null) => (v === null ? null : new Date(v).toISOString());

export type ClassRow = {
  id: string; title: string; code: string; section: string; description: string; status: "active" | "archived";
  join_code: string; created_at: string; updated_at: string; enrollment_count?: number;
};
export const toCourse = (r: ClassRow) => ({
  id: r.id, title: r.title, code: r.code, section: r.section, description: r.description, status: r.status,
  createdAt: iso(r.created_at)!, updatedAt: iso(r.updated_at)!, webUrl: `${publicUrl()}/student/classes/${r.id}`,
});
export const toTeacherCourse = (r: ClassRow) => ({ ...toCourse(r), joinCode: r.join_code, enrollmentCount: Number(r.enrollment_count ?? 0) });

export type AssignmentRow = {
  id: string; class_id: string; title: string; description: string; due_at: string; state: "draft" | "published" | "archived";
  max_points: number | null; attachment_refs: string[]; version: number; created_at: string; updated_at: string;
  turned_in_count?: number; enrolled_count?: number;
};
const assignmentBase = (r: AssignmentRow) => ({
  id: r.id, courseId: r.class_id, title: r.title, description: r.description, dueAt: iso(r.due_at)!,
  maxPoints: r.max_points, attachmentRefs: r.attachment_refs ?? [], version: r.version,
  createdAt: iso(r.created_at)!, updatedAt: iso(r.updated_at)!, webUrl: `${publicUrl()}/student/assignments/${r.id}`,
});
export const toAssignment = (r: AssignmentRow) => ({ ...assignmentBase(r), state: "published" as const });
export const toTeacherAssignment = (r: AssignmentRow) => ({
  ...assignmentBase(r), state: r.state, turnedInCount: Number(r.turned_in_count ?? 0), enrolledCount: Number(r.enrolled_count ?? 0),
});

export type MaterialRow = {
  id: string; class_id: string; assignment_id: string | null; title: string; category: string; description: string;
  current_version: number; created_at: string; updated_at: string;
  mime_type: string; file_name: string | null; size_bytes: string | number | null; sha256: string | null; source_reference: string;
};
export const toMaterial = (r: MaterialRow) => ({
  id: r.id, courseId: r.class_id, assignmentId: r.assignment_id, title: r.title, description: r.description,
  category: r.category, mimeType: r.mime_type, fileName: r.file_name, sourceReference: r.source_reference,
  version: r.current_version, sha256: r.sha256, sizeBytes: r.size_bytes === null ? null : Number(r.size_bytes),
  createdAt: iso(r.created_at)!, updatedAt: iso(r.updated_at)!,
});

export type AnnouncementRow = { id: string; class_id: string; title: string; body: string; published_at: string; updated_at: string };
export const toAnnouncement = (r: AnnouncementRow) => ({
  id: r.id, courseId: r.class_id, title: r.title, body: r.body, publishedAt: iso(r.published_at)!, updatedAt: iso(r.updated_at)!,
});

export type SubmissionRow = {
  id: string; assignment_id: string; student_id: string; status: "assigned" | "turned_in" | "returned";
  submitted_at: string | null; returned_at: string | null; feedback: { text: string; at: string } | null; version: number;
  grade_score?: string | number | null; grade_max_points?: number | null; grade_published_at?: string | null;
  due_at: string; file_name: string | null; mime_type: string | null; size_bytes: string | number | null; sha256: string | null;
};
export const toSubmission = (r: SubmissionRow) => ({
  id: r.id, assignmentId: r.assignment_id, studentId: r.student_id, status: r.status,
  late: r.submitted_at !== null && new Date(r.submitted_at) > new Date(r.due_at),
  submittedAt: iso(r.submitted_at), returnedAt: iso(r.returned_at),
  feedback: r.feedback ? { text: r.feedback.text, at: iso(r.feedback.at)! } : null,
  grade: r.status === "returned" && r.grade_score != null && r.grade_max_points != null && r.grade_published_at
    ? { score: Number(r.grade_score), maxPoints: r.grade_max_points, publishedAt: iso(r.grade_published_at)! }
    : null,
  attachment: r.file_name && r.sha256
    ? { fileName: r.file_name, mimeType: r.mime_type!, sizeBytes: Number(r.size_bytes), sha256: r.sha256 }
    : null,
  version: r.version,
  simulated: true as const,
});

export const MATERIAL_SELECT = `
  select m.*, v.mime_type, v.file_name, v.size_bytes, v.sha256, v.source_reference
    from cb_materials m join cb_material_versions v on v.material_id = m.id and v.version = m.current_version`;

export const SUBMISSION_SELECT = `
  select s.*, a.due_at, f.file_name, f.mime_type, f.size_bytes, f.sha256,
         g.score as grade_score, g.max_points as grade_max_points, g.published_at as grade_published_at
    from cb_submissions s
    join cb_assignments a on a.id = s.assignment_id
    left join cb_submission_grades g on g.submission_id = s.id
    left join lateral (select * from cb_submission_files sf where sf.submission_id = s.id order by sf.created_at desc limit 1) f on true`;
