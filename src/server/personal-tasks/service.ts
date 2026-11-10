import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { parseSavedTask } from "@/features/personal-tasks/contract";
import type { TaskDraft, TaskMutation } from "@/features/personal-tasks/contract";
import { TaskError } from "./http";

type Client = Awaited<ReturnType<typeof createClient>>;
function databaseError(error: {code: string} | null) {
  if (!error) return;
  if (error.code === "PT409" || error.code === "40001") throw new TaskError("CONFLICT", "This task changed elsewhere. Reload and review before saving again.", 409);
  if (["22023","23514","23503","22P02"].includes(error.code)) throw new TaskError("INVALID_INPUT", "Check the task fields and select one of your saved courses.", 400);
  throw new TaskError("UNAVAILABLE", "Personal tasks are unavailable. Try again shortly.", 503);
}
function saved(data: unknown) {
  if (data === null) throw new TaskError("NOT_FOUND", "This personal task is unavailable.", 404);
  return parseSavedTask(data);
}
function draftArgs(draft: TaskDraft) {
  return {p_title:draft.title,p_description:draft.description,p_due_date:draft.dueDate,p_priority:draft.priority,p_progress:draft.progress,p_course_id:draft.courseId};
}
export async function listTasks(client: Client) {
  const {data,error} = await client.rpc("m2_list_personal_tasks");
  databaseError(error);
  if (!Array.isArray(data)) throw new TaskError("UNAVAILABLE", "Your tasks could not be loaded. Try again.", 503);
  const courses = await client.from("courses").select("id,name,code,provider").order("name");
  databaseError(courses.error);
  return {tasks:data.map(saved),courses:courses.data ?? []};
}
export async function createTask(client: Client, requestId: string, draft: TaskDraft) {
  const {data,error}=await client.rpc("m2_create_personal_task",{p_request_id:requestId,...draftArgs(draft)});
  databaseError(error);
  return saved(data);
}
export async function changeTask(client: Client, itemId: string, mutation: TaskMutation) {
  const result=mutation.kind === "edit"
    ? await client.rpc("m2_update_personal_task",{p_id:itemId,p_expected_version:mutation.expectedVersion,...draftArgs(mutation.draft)})
    : await client.rpc("m2_set_personal_progress",{p_id:itemId,p_expected_version:mutation.expectedVersion,p_progress:mutation.progress});
  databaseError(result.error);
  return saved(result.data);
}
export async function deleteTask(client: Client, itemId: string, version: number) {
  const {data,error}=await client.rpc("m2_delete_personal_task",{p_id:itemId,p_expected_version:version});
  databaseError(error);
  if (!data) throw new TaskError("NOT_FOUND", "This personal task is unavailable.", 404);
  return {id:itemId};
}
