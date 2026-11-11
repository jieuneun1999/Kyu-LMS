import { taskRequest, readTaskJson, TaskError } from "@/server/personal-tasks/http";
import { listTasks, createTask } from "@/server/personal-tasks/service";
import { isObject, isUuid, parseTaskDraft } from "@/features/personal-tasks/contract";
export const runtime = "nodejs";
export function GET(request: Request) { return taskRequest(request, false, listTasks); }
export function POST(request: Request) {
  return taskRequest(request,true,async client => {
    const body=await readTaskJson(request);
    if (!isObject(body) || !isUuid(body.requestId) || Object.keys(body).some(key=>!["requestId","draft"].includes(key))) throw new TaskError("INVALID_INPUT","Invalid task request.",400);
    const draft=parseTaskDraft(body.draft);
    if (!draft.ok) throw new TaskError("INVALID_INPUT",draft.message,400);
    return createTask(client,body.requestId,draft.value);
  });
}
