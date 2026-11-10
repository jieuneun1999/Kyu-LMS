import { taskRequest, readTaskJson, TaskError } from "@/server/personal-tasks/http";
import { changeTask, deleteTask } from "@/server/personal-tasks/service";
import { isObject, isUuid, isVersion, parseTaskMutation } from "@/features/personal-tasks/contract";
type Context = {params: Promise<{itemId:string}>};
export const runtime = "nodejs";
export function PATCH(request: Request, context: Context) {
  return taskRequest(request,true,async client=> {
    const {itemId}=await context.params;
    if (!isUuid(itemId)) throw new TaskError("NOT_FOUND","This personal task is unavailable.",404);
    const mutation=parseTaskMutation(await readTaskJson(request));
    if (!mutation.ok) throw new TaskError("INVALID_INPUT",mutation.message,400);
    return changeTask(client,itemId,mutation.value);
  });
}
export function DELETE(request: Request, context: Context) {
  return taskRequest(request,true,async client=> {
    const {itemId}=await context.params;
    if (!isUuid(itemId)) throw new TaskError("NOT_FOUND","This personal task is unavailable.",404);
    const body=await readTaskJson(request);
    if (!isObject(body) || !isVersion(body.expectedVersion) || Object.keys(body).some(key=>key!=="expectedVersion")) throw new TaskError("INVALID_INPUT","Reload this task before deleting it.",400);
    return deleteTask(client,itemId,body.expectedVersion);
  });
}
