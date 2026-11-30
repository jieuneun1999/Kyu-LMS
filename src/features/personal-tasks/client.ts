import { isObject, isUuid, parseSavedTask } from "./contract";
import type { SavedTask } from "./contract";
import type { AcademicItem, Provider } from "@/features/academic-items/types";
import type {
  AccountFreshness,
  Course,
  CourseResourceFamilyState,
  CourseTopic,
  ResourceFamilyName,
  ResourceFamilyStatusValue,
} from "@/features/courses/types";
import { providerItems } from "@/features/academic-items/live-data";
import { isWorkItemDone } from "@/features/academic-items/work-status";
import type { ActivityEvent } from "@/features/updates/types";
import { currentWorkItems } from "@/features/academic-items/current-work";

const FAMILY_NAMES: readonly ResourceFamilyName[] = ["course_work", "student_submissions", "materials", "announcements", "topics"];
const FAMILY_STATUSES: readonly ResourceFamilyStatusValue[] = ["complete", "partial", "missing_scope", "failed", "skipped"];
const PROVIDERS: readonly Provider[] = ["google_classroom", "microsoft_teams", "simulated_lms"];
const SYNC_STATES = ["idle", "syncing", "succeeded", "partial", "failed"] as const;

function optionalDate(value: unknown): Date | undefined {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value) : undefined;
}

function parseTopicRow(raw: unknown, fallbackCourseId?: string): CourseTopic | null {
  if (!isObject(raw)) return null;
  const courseId = isUuid(raw.course_id) ? raw.course_id : isUuid(raw.courseId) ? raw.courseId : fallbackCourseId;
  const externalId = raw.externalTopicId ?? raw.external_topic_id ?? raw.externalId;
  if (!isUuid(raw.id) || !isUuid(courseId) || typeof externalId !== "string" || !externalId || typeof raw.name !== "string" || !raw.name.trim()) return null;
  const updatedAt = optionalDate(raw.provider_updated_at ?? raw.updatedAt ?? raw.updated_at);
  return {
    id: raw.id,
    courseId,
    externalId,
    name: raw.name,
    ...(updatedAt ? { updatedAt } : {}),
    ...(typeof raw.stale === "boolean" ? { stale: raw.stale } : {}),
  };
}

function parseResourceFamilies(raw: unknown): Course["resourceFamilies"] {
  if (!raw) return undefined;
  const out: Partial<Record<ResourceFamilyName, CourseResourceFamilyState>> = {};
  const addEntry = (familyKey: unknown, entry: unknown) => {
    const family = FAMILY_NAMES.find(f => f === familyKey);
    if (!family || !isObject(entry)) return;
    const status = FAMILY_STATUSES.find(s => s === entry.status);
    if (!status) return;
    const syncedAt = optionalDate(entry.synced_at ?? entry.syncedAt);
    const errorCode = typeof entry.error_code === "string" ? entry.error_code
      : typeof entry.errorCode === "string" ? entry.errorCode : null;
    out[family] = { status, ...(syncedAt ? { syncedAt } : {}), errorCode };
  };
  if (Array.isArray(raw)) {
    for (const entry of raw) if (isObject(entry)) addEntry(entry.family, entry);
  } else if (isObject(raw)) {
    for (const [key, entry] of Object.entries(raw)) addEntry(key, entry);
  }
  return Object.keys(out).length ? out : undefined;
}

function parseFreshness(raw: unknown): AccountFreshness[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap<AccountFreshness>(entry => {
    if (!isObject(entry)) return [];
    const provider = PROVIDERS.find(p => p === entry.provider);
    const accountId = isUuid(entry.accountId) ? entry.accountId : isUuid(entry.account_id) ? entry.account_id : null;
    const syncState = SYNC_STATES.find(s => s === (entry.syncState ?? entry.sync_state));
    if (!provider || !accountId || !syncState) return [];
    const lastSyncAt = optionalDate(entry.lastSyncAt ?? entry.last_sync_at);
    const lastAttemptAt = optionalDate(entry.lastAttemptAt ?? entry.last_attempt_at);
    const lastError = typeof entry.lastError === "string" ? entry.lastError
      : typeof entry.last_sync_error === "string" ? entry.last_sync_error : null;
    const rawScopes = entry.grantedScopes ?? entry.scopes;
    const grantedScopes = Array.isArray(rawScopes) ? rawScopes.filter((s): s is string => typeof s === "string") : [];
    return [{
      provider,
      accountId,
      syncState,
      ...(lastSyncAt ? { lastSyncAt } : {}),
      ...(lastAttemptAt ? { lastAttemptAt } : {}),
      lastError,
      grantedScopes,
    }];
  });
}

function announcementTitle(title: string, description: string | undefined): string {
  const trimmed = title.trim();
  if (trimmed) return trimmed;
  const firstLine = (description ?? "").split(/\r?\n/).map(line => line.trim()).find(Boolean) ?? "";
  if (!firstLine) return "Course announcement";
  const collapsed = firstLine.replace(/\s+/g, " ");
  return collapsed.length > 80 ? `${collapsed.slice(0, 79).trimEnd()}…` : collapsed;
}

export class TaskApiError extends Error {
  readonly code: string;
  readonly status?: string;
  readonly details?: Record<string, unknown>;
  constructor(message: string, code: string, status?: string, details?: Record<string, unknown>) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
export async function taskApi(ownerId: string, path: string, method = "GET", body?: unknown): Promise<unknown> {
  return workspaceApi(ownerId,"/api/personal-tasks"+path,method,body);
}
export async function workspaceApi(ownerId: string, path: string, method = "GET", body?: unknown, timeout = 15000): Promise<unknown> {
  const response=await fetch(path,{method,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(timeout),headers:{"X-Kyu-Student":ownerId,"Accept":"application/json",...(body === undefined ? {} : {"Content-Type":"application/json"})},body:body === undefined ? undefined : JSON.stringify(body)});
  const payload: unknown=await response.json();
  if (!response.ok || !isObject(payload) || payload.ok !== true) {
    const error=isObject(payload) && isObject(payload.error) ? payload.error : null;
    throw new TaskApiError(typeof error?.message === "string" ? error.message : "Your change could not be saved. Try again.",typeof error?.code === "string" ? error.code : "UNAVAILABLE",
      typeof error?.status === "string" ? error.status : undefined,
      isObject(error?.details) ? error.details : undefined);
  }
  if(payload.ownerId !== ownerId) throw new TaskApiError("Your account changed. Reopen the workspace before saving tasks.","SESSION_CHANGED");
  return payload.data;
}
export async function uploadTaskAttachment(
  ownerId: string,
  itemId: string,
  file: File,
  requestId: string,
  timeout = 30000
): Promise<unknown> {
  const form = new FormData();
  form.set("file", file);
  form.set("requestId", requestId);
  const response = await fetch(`/api/personal-tasks/${encodeURIComponent(itemId)}/attachments`, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
    headers: { "X-Kyu-Student": ownerId, Accept: "application/json" },
    body: form,
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok || !isObject(payload) || payload.ok !== true) {
    const error = isObject(payload) && isObject(payload.error) ? payload.error : null;
    throw new TaskApiError(
      typeof error?.message === "string"
        ? error.message
        : "Your attachment could not be uploaded. Try again.",
      typeof error?.code === "string" ? error.code : "UNAVAILABLE"
    );
  }
  if (payload.ownerId !== ownerId) {
    throw new TaskApiError(
      "Your account changed. Reopen the workspace before saving attachments.",
      "SESSION_CHANGED"
    );
  }
  return payload.data;
}

export async function deleteTaskAttachment(
  ownerId: string,
  itemId: string,
  attachmentId: string
): Promise<unknown> {
  return taskApi(
    ownerId,
    `/${encodeURIComponent(itemId)}/attachments/${encodeURIComponent(attachmentId)}`,
    "DELETE"
  );
}

export function taskItem(task: SavedTask): AcademicItem {
  return {id:task.id,type:"personal_task",title:task.title,description:task.description,source:"personal",courseId:task.course_id ?? "personal",courseName:task.course_name ?? "Personal Planning",courseCode:task.course_code ?? "PLAN",dueAt:task.due_at ? new Date(task.due_at) : undefined,createdAt:new Date(task.created_at),updatedAt:new Date(task.updated_at),personalProgress:task.progress,priority:task.priority,completedAt:task.completed_at ? new Date(task.completed_at) : undefined,version:task.version,isDemo:false,personalAttachments:task.attachments};
}
export function taskSnapshot(input: unknown) {
  if (!isObject(input) || !Array.isArray(input.tasks) || !Array.isArray(input.courses)) throw new Error("Your tasks could not be loaded. Try again.");
  const tasks=input.tasks.map(parseSavedTask).map(taskItem);
  const topTopics = Array.isArray(input.topics)
    ? input.topics.map(t => parseTopicRow(t)).filter((t): t is CourseTopic => t !== null) : [];
  const courses: Course[]=input.courses.map(course=> {
    if (!isObject(course) || !isUuid(course.id) || typeof course.name !== "string" || !(course.code===null || typeof course.code==="string") || (course.provider!=="google_classroom" && course.provider!=="microsoft_teams" && course.provider!=="simulated_lms")) throw new Error("Your saved courses could not be loaded.");
    const courseId = course.id;
    const meta = isObject(course.provider_metadata) ? course.provider_metadata : null;
    const sourceUrl=course.provider!=="simulated_lms" && meta && typeof meta.sourceUrl==="string" ? meta.sourceUrl : undefined;
    if(sourceUrl && new URL(sourceUrl).origin!=="https://classroom.google.com") throw new Error("Invalid course source link.");
    const section = typeof course.section === "string" && course.section ? course.section
      : meta && typeof meta.section === "string" && meta.section ? meta.section : undefined;
    const room = course.provider === "google_classroom" && typeof meta?.room === "string" ? meta.room.trim() : "";
    const subject = course.provider === "google_classroom" && typeof meta?.subject === "string" ? meta.subject.trim() : "";
    const courseState = typeof course.course_state === "string" ? course.course_state
      : meta && typeof meta.state === "string" ? meta.state : undefined;
    const rawClassroomRole = course.classroom_role ?? meta?.classroomRole;
    const classroomRole = rawClassroomRole === "student" || rawClassroomRole === "teacher" ? rawClassroomRole : undefined;
    const lectureRole = course.lecture_role === "instructor" || course.lecture_role === "student" ? course.lecture_role
      : course.lecture_role === null ? null : undefined;
    const courseTopics = Array.isArray(course.topics)
      ? course.topics.map(t => parseTopicRow(t, courseId)).filter((t): t is CourseTopic => t !== null)
      : topTopics.filter(t => t.courseId === courseId);
    const resourceFamilies = parseResourceFamilies(course.resource_families ?? course.resourceFamilies);
    return {
      id:courseId,name:course.name,code:course.code ?? course.name,source:course.provider,provider:course.provider,itemCount:0,upcomingCount:0,isDemo:false,stale:course.stale===true,sourceUrl,
      providerLink:course.provider==="simulated_lms" ? `/api/courses/${courseId}/provider` : undefined,
      lastSyncedAt:optionalDate(course.synced_at),
      ...(section !== undefined ? { section } : {}),
      ...(room ? { room } : {}),
      ...(subject ? { subject } : {}),
      ...(courseState !== undefined ? { courseState } : {}),
      ...(classroomRole !== undefined ? { classroomRole } : {}),
      ...(lectureRole !== undefined ? { lectureRole } : {}),
      ...(courseTopics.length || Array.isArray(course.topics) ? { topics: courseTopics } : {}),
      ...(resourceFamilies ? { resourceFamilies } : {}),
    };
  });
  const provider=providerItems(input.providerItems ?? [],courses,input.submissionReceipts);
  // Work items (assignments and activities) go to tasks; resources and announcements stay separate.
  const items=[...tasks,...provider.filter(i=>i.type!=="resource" && i.type!=="announcement")];
  // Preserve Mae's CourseMaterialsCard invariant: store.materials holds simulated_lms resources; Classroom resources use classroomMaterials.
  const materials=provider.filter(i=>i.type==="resource" && i.source==="simulated_lms");
  const classroomMaterials=provider.filter(i=>i.type==="resource" && i.source==="google_classroom");
  const events: ActivityEvent[]=currentWorkItems(provider.filter(i=>i.type==="announcement"),courses).map(i=>({
    id:i.id,
    title:announcementTitle(i.title, i.description),
    content:i.description,
    author:i.authorName ?? "Course instructor",
    courseCode:i.courseCode,courseName:i.courseName,courseId:i.courseId,source:i.source,
    ...(i.sourceUrl ? { sourceUrl: i.sourceUrl } : {}),
    ...(i.attachments ? { attachments: i.attachments } : {}),
    timestamp:i.createdAt,isRead:false,isDemo:false
  })).sort((a,b)=>b.timestamp.getTime()-a.timestamp.getTime());
  for(const course of courses) { course.itemCount=items.filter(i=>i.courseId===course.id).length;course.upcomingCount=items.filter(i=>i.courseId===course.id && !isWorkItemDone(i)).length; }
  const topics = topTopics.length ? topTopics : courses.flatMap(c => c.topics ?? []);
  const freshness = parseFreshness(input.freshness);
  return {tasks:items,courses,materials,classroomMaterials,events,topics,freshness,providerReady:input.providerReady!==false};
}
