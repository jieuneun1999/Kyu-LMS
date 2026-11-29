import "server-only";
import { createHash } from "node:crypto";
import { isUuid } from "@/features/personal-tasks/contract";
import { SIMULATED_MAX_BYTES, type SimulatedReceipt } from "@/features/simulated-lms/contract";
import { kyuRpc, SimulatedLmsError } from "./config";
import { CourseBridgeClient, submissionFeedbackMetadata, type CbSubmission } from "./client";
import { simulatedLmsConnection } from "./connection";

const EXTENSIONS = new Set(["pdf", "docx", "pptx"]);

async function context(ownerId: string, itemId: string) {
  if (!isUuid(itemId)) throw new SimulatedLmsError("INVALID_INPUT", "Unknown item.", 404);
  const connection = simulatedLmsConnection();
  const ctx = await kyuRpc(connection.config, "kyu_simulated_lms_submission", { p_action: "context", p_user_id: ownerId, p_item_id: itemId, p_args: {} });
  if (!ctx || typeof ctx.externalId !== "string") throw new SimulatedLmsError("INVALID_INPUT", "This item is not a simulated LMS assignment.", 404);
  if (ctx.status !== "connected") throw new SimulatedLmsError("RECONNECT_REQUIRED");
  if (ctx.stale === true) throw new SimulatedLmsError("PROVIDER_REJECTED", "This assignment is no longer available in the simulated LMS. Sync and try again.", 409);
  const grant = await connection.accessGrant(ownerId);
  return { connection, grant, assignmentId: ctx.externalId.slice("assignment:".length), client: new CourseBridgeClient(connection.config.baseUrl, grant.accessToken) };
}

async function record(ownerId: string, itemId: string, config: Parameters<typeof kyuRpc>[0], s: CbSubmission) {
  const feedback = submissionFeedbackMetadata(s);
  const saved = await kyuRpc(config, "kyu_simulated_lms_submission", { p_action: "confirm", p_user_id: ownerId, p_item_id: itemId,
    p_args: { submissionId: s.id, state: s.status, ...(feedback ? { feedback } : {}) } });
  if (!saved) throw new SimulatedLmsError("VERIFICATION_FAILED");
}

/** GET: re-reads the student's own submission from Simulated Microsoft Teams and refreshes Kyu's receipt. */
export async function inspectSimulatedSubmission(ownerId: string, itemId: string) {
  const { connection, grant, assignmentId, client } = await context(ownerId, itemId);
  const mine = (await client.submissions()).find((s) => s.assignmentId === assignmentId && s.studentId === grant.studentId) ?? null;
  if (mine) await record(ownerId, itemId, connection.config, mine);
  return { submission: mine && { id: mine.id, state: mine.status, late: mine.late, submittedAt: mine.submittedAt, returnedAt: mine.returnedAt, feedback: mine.feedback, grade: mine.grade, attachment: mine.attachment } };
}

/** PUT: uploads one file to Simulated Microsoft Teams, then confirms it only from an independent read of the stored submission. */
export async function submitToSimulatedLms(ownerId: string, itemId: string, request: Request): Promise<SimulatedReceipt> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > SIMULATED_MAX_BYTES + 64 * 1024) throw new SimulatedLmsError("INVALID_INPUT", "Files must be 10 MB or smaller.", 413);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) throw new SimulatedLmsError("INVALID_INPUT", "Choose a PDF, DOCX or PPTX file to turn in.");
  if (file.size > SIMULATED_MAX_BYTES) throw new SimulatedLmsError("INVALID_INPUT", "Files must be 10 MB or smaller.", 413);
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!EXTENSIONS.has(extension) || file.name.length > 150) throw new SimulatedLmsError("INVALID_INPUT", "Only PDF, DOCX or PPTX files can be turned in.", 415);

  const { connection, grant, assignmentId, client } = await context(ownerId, itemId);
  const bytes = Buffer.from(await file.arrayBuffer());
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  // Same owner, item and file bytes → same key, so a retried request cannot create a second submission.
  const key = createHash("sha256").update(`kyu:${ownerId}:${itemId}:${sha256}:${file.name}`).digest("base64url");
  const created = await client.submit(assignmentId, new File([bytes], file.name, { type: file.type }), key);

  const observed = await client.submission(created.id);
  if (observed.studentId !== grant.studentId || observed.assignmentId !== assignmentId || observed.attachment?.sha256 !== sha256 ||
    (observed.status !== "turned_in" && observed.status !== "returned")) throw new SimulatedLmsError("VERIFICATION_FAILED");
  await record(ownerId, itemId, connection.config, observed);
  return { itemId, submissionId: observed.id, state: observed.status, confirmed: true, fileName: observed.attachment.fileName,
    sha256, late: observed.late, submittedAt: observed.submittedAt };
}
