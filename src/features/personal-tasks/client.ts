import { isObject, isUuid, parseSavedTask } from "./contract";
import type { SavedTask } from "./contract";
import type { AcademicItem } from "@/features/academic-items/types";
import type { Course } from "@/features/courses/types";
import { providerItems } from "@/features/academic-items/live-data";
export class TaskApiError extends Error {
  readonly code: string;
  constructor(message: string, code: string) { super(message); this.code=code; }
}
export async function taskApi(ownerId: string, path: string, method = "GET", body?: unknown): Promise<unknown> {
  return workspaceApi(ownerId,"/api/personal-tasks"+path,method,body);
}
export async function workspaceApi(ownerId: string, path: string, method = "GET", body?: unknown, timeout = 15000): Promise<unknown> {
  const response=await fetch(path,{method,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(timeout),headers:{"X-Kyu-Student":ownerId,"Accept":"application/json",...(body === undefined ? {} : {"Content-Type":"application/json"})},body:body === undefined ? undefined : JSON.stringify(body)});
  const payload: unknown=await response.json();
  if (!response.ok || !isObject(payload) || payload.ok !== true) {
    const error=isObject(payload) && isObject(payload.error) ? payload.error : null;
    throw new TaskApiError(typeof error?.message === "string" ? error.message : "Your change could not be saved. Try again.",typeof error?.code === "string" ? error.code : "UNAVAILABLE");
  }
  if(payload.ownerId !== ownerId) throw new TaskApiError("Your account changed. Reopen the workspace before saving tasks.","SESSION_CHANGED");
  return payload.data;
}
export function taskItem(task: SavedTask): AcademicItem {
  return {id:task.id,type:"personal_task",title:task.title,description:task.description,source:"personal",courseId:task.course_id ?? "personal",courseName:task.course_name ?? "Personal Planning",courseCode:task.course_code ?? "PLAN",dueAt:task.due_at ? new Date(task.due_at) : undefined,createdAt:new Date(task.created_at),updatedAt:new Date(task.updated_at),personalProgress:task.progress,priority:task.priority,completedAt:task.completed_at ? new Date(task.completed_at) : undefined,version:task.version,isDemo:false};
}
export function taskSnapshot(input: unknown) {
  if (!isObject(input) || !Array.isArray(input.tasks) || !Array.isArray(input.courses)) throw new Error("Your tasks could not be loaded. Try again.");
  const tasks=input.tasks.map(parseSavedTask).map(taskItem);
  const courses: Course[]=input.courses.map(course=> {
    if (!isObject(course) || !isUuid(course.id) || typeof course.name !== "string" || !(course.code===null || typeof course.code==="string") || (course.provider!=="google_classroom" && course.provider!=="microsoft_teams")) throw new Error("Your saved courses could not be loaded.");
    const sourceUrl=isObject(course.provider_metadata) && typeof course.provider_metadata.sourceUrl==="string" ? course.provider_metadata.sourceUrl : undefined;
    if(sourceUrl && new URL(sourceUrl).origin!=="https://classroom.google.com") throw new Error("Invalid course source link.");
    return {id:course.id,name:course.name,code:course.code ?? "COURSE",source:course.provider,provider:course.provider,itemCount:0,upcomingCount:0,isDemo:false,stale:course.stale===true,sourceUrl,lastSyncedAt:typeof course.synced_at==="string" && Number.isFinite(Date.parse(course.synced_at)) ? new Date(course.synced_at) : undefined};
  });
  const items=[...tasks,...providerItems(input.providerItems ?? [],courses,input.submissionReceipts)];
  for(const course of courses) { course.itemCount=items.filter(i=>i.courseId===course.id).length;course.upcomingCount=items.filter(i=>i.courseId===course.id && i.personalProgress==="todo").length; }
  return {tasks:items,courses,providerReady:input.providerReady!==false};
}
