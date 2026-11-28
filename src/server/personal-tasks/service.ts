import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { parseSavedTask, isObject, isUuid } from "@/features/personal-tasks/contract";
import type { TaskDraft, TaskMutation } from "@/features/personal-tasks/contract";
import { TaskError } from "./http";
import { AttachmentFileError, validatePersonalAttachmentFile } from "./attachment-file";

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

export interface StoredAttachmentPayload {
  id: string;
  item_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  bytes: Buffer;
}

export async function addTaskAttachment(
  ownerId: string,
  itemId: string,
  requestId: string,
  file: { name: string; type: string; bytes: Buffer }
) {
  try {
    const validated = validatePersonalAttachmentFile(file.name, file.type, file.bytes);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new TaskError("UNAVAILABLE", "Attachment storage is unavailable.", 503);
    const response = await fetch(new URL("/rest/v1/rpc/m2_add_validated_task_attachment", url), {
      method: "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
        ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
      },
      body: JSON.stringify({
        p_owner: ownerId,
        p_item_id: itemId,
        p_request_id: requestId,
        p_file_name: validated.fileName,
        p_mime_type: validated.mimeType,
        p_size_bytes: validated.sizeBytes,
        p_content_base64: validated.contentBase64,
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    const data: unknown = await response.json();
    const error = !response.ok && isObject(data) ? data : undefined;
    if (error?.code === "PT409") {
      throw new TaskError("CONFLICT", "This upload request already belongs to another file. Choose the file again.", 409);
    }
    if (typeof error?.message === "string" && error.message.includes("Maximum attachments reached")) {
      throw new TaskError("INVALID_INPUT", "Each personal task can have up to 10 attachments.", 400);
    }
    if (!response.ok) databaseError({ code: typeof error?.code === "string" ? error.code : "UNAVAILABLE" });
    return saved(data);
  } catch (err) {
    if (err instanceof AttachmentFileError) {
      throw new TaskError("INVALID_INPUT", err.message, err.status);
    }
    throw err;
  }
}

export async function removeTaskAttachment(client: Client, itemId: string, attachmentId: string) {
  const { data, error } = await client.rpc("m2_delete_personal_task_attachment", {
    p_item_id: itemId,
    p_attachment_id: attachmentId,
  });
  databaseError(error);
  return saved(data);
}

export async function getTaskAttachment(
  client: Client,
  itemId: string,
  attachmentId: string
): Promise<StoredAttachmentPayload | null> {
  const { data, error } = await client.rpc("m2_get_personal_task_attachment", {
    p_item_id: itemId,
    p_attachment_id: attachmentId,
  });
  databaseError(error);
  if (!isObject(data) || !isUuid(data.id) || !isUuid(data.item_id)) return null;
  if (
    typeof data.file_name !== "string" ||
    typeof data.mime_type !== "string" ||
    typeof data.size_bytes !== "number" ||
    typeof data.content_base64 !== "string"
  ) {
    return null;
  }
  return {
    id: data.id,
    item_id: data.item_id,
    file_name: data.file_name,
    mime_type: data.mime_type,
    size_bytes: data.size_bytes,
    bytes: Buffer.from(data.content_base64, "base64"),
  };
}
