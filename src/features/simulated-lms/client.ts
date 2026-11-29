import { isObject } from "@/features/personal-tasks/contract";
import { TaskApiError } from "@/features/personal-tasks/client";
import { parseObservation, type SimulatedGrade, type SimulatedReceipt } from "./contract";

const base = (itemId: string) => `/api/academic-items/${encodeURIComponent(itemId)}`;

async function json(response: Response, ownerId: string) {
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok || !isObject(payload) || payload.ok !== true) {
    const error = isObject(payload) && isObject(payload.error) ? payload.error : null;
    throw new TaskApiError(typeof error?.message === "string" ? error.message : "The simulated LMS could not be reached.", typeof error?.code === "string" ? error.code : "UNAVAILABLE");
  }
  if (payload.ownerId !== ownerId) throw new TaskApiError("Your account changed. Reopen the workspace.", "SESSION_CHANGED");
  return payload.data;
}

/** Uploads one file through Kyu; resolves only after Kyu independently re-read the stored submission. */
export async function turnInSimulated(ownerId: string, itemId: string, file: File): Promise<SimulatedReceipt> {
  const form = new FormData();
  form.set("file", file, file.name);
  const response = await fetch(base(itemId) + "/simulated-submission", {
    method: "PUT", body: form, credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(60_000),
    headers: { "X-Kyu-Student": ownerId, Accept: "application/json" },
  });
  const data = await json(response, ownerId);
  if (!isObject(data) || data.confirmed !== true || typeof data.submissionId !== "string") throw new TaskApiError("The submission was not confirmed. Check the simulated LMS before retrying.", "VERIFICATION_FAILED");
  return data as unknown as SimulatedReceipt;
}

export type SimulatedReadback = { state: "assigned" | "turned_in" | "returned"; late: boolean; submittedAt: string | null; feedback: { text: string; at: string } | null; grade: SimulatedGrade | null; fileName: string | null } | null;

export async function readSimulated(ownerId: string, itemId: string): Promise<SimulatedReadback> {
  const response = await fetch(base(itemId) + "/simulated-submission", {
    credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(30_000), headers: { "X-Kyu-Student": ownerId, Accept: "application/json" },
  });
  const data = await json(response, ownerId);
  if (!isObject(data)) throw new TaskApiError("The submission status could not be read.", "UNAVAILABLE");
  const s = data.submission;
  if (s === null) return null;
  const o = isObject(s) ? parseObservation({ ...s, state: s.state }) : null;
  if (!o || !isObject(s)) throw new TaskApiError("The submission status could not be read.", "UNAVAILABLE");
  const attachment = isObject(s.attachment) && typeof s.attachment.fileName === "string" ? s.attachment.fileName : null;
  return { state: o.state, late: s.late === true, submittedAt: typeof s.submittedAt === "string" ? s.submittedAt : null, feedback: o.feedback, grade: o.grade, fileName: attachment };
}

/** Downloads a Simulated Microsoft Teams material via Kyu's proxy and saves it with its original name. */
export async function openSimulatedMaterial(ownerId: string, itemId: string, fileName: string) {
  const response = await fetch(base(itemId) + "/simulated-material", {
    credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(30_000), headers: { "X-Kyu-Student": ownerId },
  });
  if ((response.headers.get("content-type") ?? "").includes("application/json")) {
    const data = await json(response, ownerId);
    if (isObject(data) && typeof data.url === "string" && data.url.startsWith("https://")) window.open(data.url, "_blank", "noopener,noreferrer");
    return;
  }
  if (!response.ok) throw new TaskApiError("The material could not be opened.", "UNAVAILABLE");
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement("a");
  a.href = url; a.download = fileName; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
