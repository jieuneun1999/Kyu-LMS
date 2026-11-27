export type PersonalProgress = "todo" | "done";
export type TaskPriority = "low" | "normal" | "high";
export const PERSONAL_ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const PERSONAL_ATTACHMENT_MAX_COUNT = 10;
export const PERSONAL_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
] as const;
export const PERSONAL_ATTACHMENT_MIME_TYPES = [
  ...PERSONAL_IMAGE_MIME_TYPES,
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;
export const PERSONAL_ATTACHMENT_ACCEPT =
  "image/png,image/jpeg,image/gif,image/webp,.png,.jpg,.jpeg,.gif,.webp,.pdf,.docx,.pptx,.xlsx,.txt,.md,.csv";
export interface TaskAttachment {
  id: string;
  item_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}
export function isImageAttachment(mimeType: string): boolean {
  return (PERSONAL_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType);
}
export function formatAttachmentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
export interface TaskDraft {
  title: string;
  description: string;
  dueDate: string | null;
  courseId: string | null;
  priority: TaskPriority;
  progress: PersonalProgress;
}
export interface SavedTask {
  id: string;
  title: string;
  description: string;
  due_at: string | null;
  created_at: string;
  updated_at: string;
  progress: PersonalProgress;
  priority: TaskPriority;
  completed_at: string | null;
  version: number;
  course_id: string | null;
  course_name: string | null;
  course_code: string | null;
  attachments: TaskAttachment[];
}
export type TaskMutation = { kind: "edit"; draft: TaskDraft; expectedVersion: number }
  | { kind: "progress"; progress: PersonalProgress; expectedVersion: number };
type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
function isProgress(value: unknown): value is PersonalProgress { return value === "todo" || value === "done"; }
function isPriority(value: unknown): value is TaskPriority { return value === "low" || value === "normal" || value === "high"; }
export function isVersion(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value >= 1; }
function hasOnly(value: Record<string, unknown>, keys: string[]) { return Object.keys(value).every(key => keys.includes(key)); }
export function manilaDeadline(date: string): string {
  return new Date(date + "T23:59:59+08:00").toISOString();
}
export function manilaDate(timestamp: string): string {
  return new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date(timestamp));
}
function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^(19|[2-9][0-9])[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}
export function parseTaskDraft(input: unknown): Parsed<TaskDraft> {
  if (!isObject(input) || !hasOnly(input,["title","description","dueDate","courseId","priority","progress"])) return {ok:false,message:"Invalid task fields."};
  if (typeof input.title !== "string" || !input.title.trim() || [...input.title.trim()].length > 300) return {ok:false,message:"Enter a title of 1 to 300 characters."};
  if (typeof input.description !== "string" || [...input.description].length > 10000) return {ok:false,message:"Notes must be at most 10,000 characters."};
  if (input.dueDate !== null && !isDate(input.dueDate)) return {ok:false,message:"Choose a valid date from 1900 onward."};
  if (input.courseId !== null && !isUuid(input.courseId)) return {ok:false,message:"Choose a saved course that belongs to you."};
  if (!isPriority(input.priority) || !isProgress(input.progress)) return {ok:false,message:"Choose a supported priority and To do or Done."};
  return {ok:true,value:{title:input.title.trim(),description:input.description,dueDate:input.dueDate,courseId:input.courseId,priority:input.priority,progress:input.progress}};
}
export function parseTaskMutation(input: unknown): Parsed<TaskMutation> {
  if (!isObject(input) || !isVersion(input.expectedVersion)) return {ok:false,message:"Reload this task before saving."};
  if (input.kind === "progress" && hasOnly(input,["kind","progress","expectedVersion"]) && isProgress(input.progress)) return {ok:true,value:{kind:"progress",progress:input.progress,expectedVersion:input.expectedVersion}};
  if (input.kind === "edit" && hasOnly(input,["kind","draft","expectedVersion"])) {
    const draft = parseTaskDraft(input.draft);
    if (draft.ok) return {ok:true,value:{kind:"edit",draft:draft.value,expectedVersion:input.expectedVersion}};
    return draft;
  }
  return {ok:false,message:"Invalid task change."};
}
function isTimestamp(value: unknown): value is string { return typeof value === "string" && Number.isFinite(Date.parse(value)); }
export function parseTaskAttachment(input: unknown): TaskAttachment {
  if (
    !isObject(input) ||
    !isUuid(input.id) ||
    !isUuid(input.item_id) ||
    typeof input.file_name !== "string" ||
    !input.file_name.trim() ||
    typeof input.mime_type !== "string" ||
    typeof input.size_bytes !== "number" ||
    !Number.isSafeInteger(input.size_bytes) ||
    input.size_bytes < 1 ||
    !isTimestamp(input.created_at)
  ) {
    throw new Error("The saved task attachment could not be read. Reload and try again.");
  }
  return {
    id: input.id,
    item_id: input.item_id,
    file_name: input.file_name,
    mime_type: input.mime_type,
    size_bytes: input.size_bytes,
    created_at: input.created_at,
  };
}
export function parseSavedTask(input: unknown): SavedTask {
  if (!isObject(input) || !isUuid(input.id) || typeof input.title !== "string" || typeof input.description !== "string"
    || !isTimestamp(input.created_at) || !isTimestamp(input.updated_at) || !isVersion(input.version)
    || !isProgress(input.progress) || !isPriority(input.priority)
    || !(input.due_at === null || isTimestamp(input.due_at))
    || !(input.completed_at === null || isTimestamp(input.completed_at))
    || ((input.progress === "done") !== (input.completed_at !== null))
    || !(input.course_id === null || isUuid(input.course_id))
    || !(input.course_name === null || typeof input.course_name === "string")
    || !(input.course_code === null || typeof input.course_code === "string")) throw new Error("The saved task could not be read. Reload and try again.");
  const rawAttachments = input.attachments ?? [];
  if (!Array.isArray(rawAttachments)) throw new Error("The saved task attachments could not be read. Reload and try again.");
  const attachments = rawAttachments.map(parseTaskAttachment);
  return {id:input.id,title:input.title,description:input.description,due_at:input.due_at,created_at:input.created_at,updated_at:input.updated_at,progress:input.progress,priority:input.priority,completed_at:input.completed_at,version:input.version,course_id:input.course_id,course_name:input.course_name,course_code:input.course_code,attachments};
}

export function taskOwnerMatches(expected: unknown, authenticatedId: string): boolean {
  return isUuid(expected) && expected === authenticatedId;
}
