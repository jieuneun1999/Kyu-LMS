export type PersonalProgress = "todo" | "done";
export type TaskPriority = "low" | "normal" | "high";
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
  return {id:input.id,title:input.title,description:input.description,due_at:input.due_at,created_at:input.created_at,updated_at:input.updated_at,progress:input.progress,priority:input.priority,completed_at:input.completed_at,version:input.version,course_id:input.course_id,course_name:input.course_name,course_code:input.course_code};
}

export function taskOwnerMatches(expected: unknown, authenticatedId: string): boolean {
  return isUuid(expected) && expected === authenticatedId;
}
