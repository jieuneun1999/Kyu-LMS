import "server-only";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import type { GoogleCapability, GoogleSubmissionView } from "@/features/submissions/google-pilot";
import type { createClient } from "@/lib/supabase/server";
import { isHiddenCourse, isHiddenProviderItem } from "@/server/workspace-catalogue";
import { googleConnection } from "./connection";
import { googleSubmissionsEnabled } from "./config";
import { GoogleConnectionError } from "./oauth";
import { AcademicError } from "./request";
import { readSubmissionFile, SubmissionFileError } from "./submission-file";
import {
  GoogleSubmissionProvider, inspectStudentSubmission, writeAndReadStudentSubmission,
  ProviderError, providerId, type SubmissionInspection, type VerifiedSubmission,
} from "./submission-provider";

type Action = "inspect" | "upload" | "attach" | "turn_in";
type Slot = {
  lease: string | null;
  pending: boolean;
  resource: "uploaded" | "attached" | null;
  file: { id: string; name: string; mime: string; hash: string; size: number } | null;
};

const unavailable = (capability: GoogleCapability): GoogleSubmissionView =>
  ({ capability, state: null, verifiedAt: null, file: null, pending: false });

function readSlot(data: unknown): Slot {
  if (!isObject(data) || typeof data.pending !== "boolean") {
    throw new AcademicError("SUBMISSION_UNAVAILABLE", "Submission availability could not be verified.");
  }
  const file = data.driveId === null ? null : {
    id: providerId(data.driveId), name: String(data.name), mime: String(data.mime),
    hash: String(data.hash), size: Number(data.size),
  };
  return {
    file, pending: data.pending, lease: isUuid(data.lease) ? data.lease : null,
    resource: data.resource === "attached" || data.resource === "uploaded" ? data.resource : null,
  };
}

function view(inspection: SubmissionInspection, slot: Slot): GoogleSubmissionView {
  const { submission } = inspection;
  return {
    capability: inspection.capability, state: submission?.state ?? null,
    verifiedAt: submission?.verifiedAt ?? null, pending: slot.pending,
    ...(submission?.submittedAt ? { submittedAt: submission.submittedAt } : {}),
    ...(submission?.assignedGrade !== undefined ? { assignedGrade: submission.assignedGrade } : {}),
    file: slot.file ? {
      name: slot.file.name, state: submission?.attachmentIds.includes(slot.file.id)
        ? "attached" : slot.resource ? "uploaded" : "pending",
    } : null,
  };
}

async function submissionContext(owner: string, client: Awaited<ReturnType<typeof createClient>>, itemId: string) {
  if (!isUuid(itemId) || isHiddenProviderItem(owner, itemId)) throw new AcademicError("NOT_FOUND", "Assignment unavailable.", 404);
  const { data: item, error } = await client.from("academic_items")
    .select("connected_account_id,provider_metadata,external_id,course_id")
    .eq("id", itemId).eq("user_id", owner).eq("provider", "google_classroom").maybeSingle();
  if (error) throw new AcademicError("SUBMISSION_UNAVAILABLE", "Submission availability could not be verified.");
  if (!item || (item.course_id && isHiddenCourse(owner, item.course_id))) throw new AcademicError("NOT_FOUND", "Assignment unavailable.", 404);
  if (!googleSubmissionsEnabled() || !isObject(item.provider_metadata)) return { capability: "read_only" as const };
  const courseId = providerId(item.provider_metadata.courseExternalId);
  const workId = providerId(item.provider_metadata.workId);
  if (item.external_id !== JSON.stringify([courseId, workId])) throw new AcademicError("SUBMISSION_UNAVAILABLE", "Assignment identity could not be verified.");
  const connection = googleConnection();
  const grant = await connection.accessGrant(owner);
  if (grant.accountId !== item.connected_account_id) return { capability: "wrong_account" as const };
  const provider = new GoogleSubmissionProvider(grant.accessToken);
  const target = { courseId, workId, sub: grant.sub, scopes: grant.scopes };
  let lease: string | null = null;

  async function command(action: string, args: object = {}): Promise<Slot> {
    const config = connection.config;
    const response = await fetch(new URL("/rest/v1/rpc/kyu_google_submission", config.supabaseUrl), {
      method: "POST", headers: {
        apikey: config.serviceKey, "Content-Type": "application/json",
        ...(config.serviceKey.startsWith("eyJ") ? { Authorization: `Bearer ${config.serviceKey}` } : {}),
      },
      body: JSON.stringify({ p_action: action, p_user_id: owner, p_item_id: itemId, p_account_id: grant.accountId,
        p_args: { ...args, version: grant.version, sub: grant.sub, lease } }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    const data: unknown = response.ok ? await response.json() : null;
    if (isObject(data) && (data.busy === true || data.superseded === true)) {
      throw new AcademicError("SUBMISSION_BUSY", "Another check is in progress. Check Google Classroom status again.", 409);
    }
    return readSlot(data);
  }

  async function observe(submission: VerifiedSubmission) {
    return command("observe", {
      submissionId: submission.id, state: submission.state, verifiedAt: submission.verifiedAt,
      attachmentIds: submission.attachmentIds,
    });
  }

  return {
    command, observe, provider, target,
    inspect: () => inspectStudentSubmission(provider, target),
    async claim() {
      const slot = await command("claim");
      if (!slot.lease) throw new AcademicError("SUBMISSION_UNAVAILABLE", "The submission action could not be started.");
      lease = slot.lease;
      return slot;
    },
  };
}

type Context = Exclude<Awaited<ReturnType<typeof submissionContext>>, { capability: GoogleCapability }>;

async function upload(ctx: Context, slot: Slot, file: Awaited<ReturnType<typeof readSubmissionFile>>) {
  if (!slot.file) {
    const id = await ctx.provider.allocateDriveId();
    slot = await ctx.command("reserve", { id, name: file.name, mime: file.mime, hash: file.hash, size: file.size });
  }
  const saved = slot.file;
  if (!saved || saved.hash !== file.hash || saved.name !== file.name || saved.mime !== file.mime || saved.size !== file.size) {
    throw new AcademicError("FILE_CHANGED", "Select the original file to recover this upload. For a different file, use Google Classroom.", 409);
  }
  if (!await ctx.provider.driveFile(saved.id, saved)) {
    await ctx.command("check");
    try {
      await ctx.provider.uploadDriveFile(saved.id, file);
    } catch (error) {
      if (!(error instanceof ProviderError && (error.status === 409 || error.status >= 500))) throw error;
    }
    if (!await ctx.provider.driveFile(saved.id, saved)) {
      throw new AcademicError("DRIVE_UNCONFIRMED", "Drive did not confirm the upload. Retry with the same file.");
    }
  }
  return ctx.command("uploaded");
}

async function writeClassroom(ctx: Context, action: "attach" | "turn_in", slot: Slot, before: VerifiedSubmission) {
  const file = slot.file;
  if (!file || !await ctx.provider.driveFile(file.id, file)) {
    throw new AcademicError("FILE_UNAVAILABLE", "Google Drive could not verify this file. Check it in Google Classroom.", 409);
  }
  if (action === "attach" && before.attachmentCount >= 20) {
    throw new AcademicError("ATTACHMENT_LIMIT", "This submission already has 20 attachments. Manage them in Google Classroom.", 409);
  }
  if (action === "turn_in" && !before.attachmentIds.includes(file.id)) {
    throw new AcademicError("ATTACHMENT_REQUIRED", "Attach the verified file before turning in your work.", 409);
  }
  await ctx.command("mark", { operation: action });
  const { actual, denied } = await writeAndReadStudentSubmission(ctx.provider, ctx.target, before, action, file.id);
  if (!actual) {
    return view({ capability: "provider_unavailable", submission: null }, { ...slot, pending: true });
  }
  const confirmed = action === "attach" ? actual.attachmentIds.includes(file.id) : actual.state === "TURNED_IN";
  const observed = await ctx.observe(actual);
  if (!confirmed && denied && observed.pending) {
    await ctx.command("denied");
    throw new AcademicError("GOOGLE_DENIED", "Google Classroom refused the change. Check the assignment in Google Classroom before retrying.", 403);
  }
  if (actual.state === "TURNED_IN") return view({ capability: "already_submitted", submission: actual }, observed);
  if (observed.pending) return view({ capability: "provider_unavailable", submission: actual }, observed);
  const latest = await ctx.inspect();
  return view(latest, latest.submission ? await ctx.observe(latest.submission) : observed);
}

export async function googleSubmission(owner: string, client: Awaited<ReturnType<typeof createClient>>, itemId: string,
  action: Action, request: Request): Promise<GoogleSubmissionView> {
  try {
    const ctx = await submissionContext(owner, client, itemId);
    if (ctx.capability) return unavailable(ctx.capability);
    if (action === "inspect") {
      const inspection = await ctx.inspect();
      const slot = inspection.submission ? await ctx.observe(inspection.submission) : await ctx.command("inspect");
      return view(inspection, slot);
    }
    const file = action === "upload" ? await readSubmissionFile(request) : null;
    if (action === "turn_in" && request.headers.get("x-kyu-confirm") !== "turn-in") {
      throw new AcademicError("CONFIRMATION_REQUIRED", "Confirm that you want to turn in this assignment.", 400);
    }
    const preliminary = await ctx.inspect();
    if (preliminary.capability !== "eligible") {
      return view(preliminary, preliminary.submission ? await ctx.observe(preliminary.submission) : await ctx.command("inspect"));
    }
    await ctx.claim();
    try {
      const inspection = await ctx.inspect();
      if (!inspection.submission) return view(inspection, await ctx.command("inspect"));
      let slot = await ctx.observe(inspection.submission);
      if (inspection.capability !== "eligible" || slot.pending) return view(inspection, slot);
      if (file) {
        if (slot.file && inspection.submission.attachmentIds.includes(slot.file.id)) return view(inspection, slot);
        slot = await upload(ctx, slot, file);
        return view(inspection, slot);
      }
      if (action !== "turn_in" && slot.file && inspection.submission.attachmentIds.includes(slot.file.id)) return view(inspection, slot);
      return await writeClassroom(ctx, action === "turn_in" ? "turn_in" : "attach", slot, inspection.submission);
    } finally {
      await ctx.command("release").catch(() => {});
    }
  } catch (error) {
    if (error instanceof GoogleConnectionError && error.code === "RECONNECT_REQUIRED") return unavailable("reconnect_required");
    if (error instanceof SubmissionFileError) throw new AcademicError("INVALID_FILE", error.message, error.status);
    if (error instanceof ProviderError) {
      if (error.status === 401) return unavailable("reconnect_required");
      throw new AcademicError("PROVIDER_UNAVAILABLE", "Google could not verify the file or submission. Check its status before retrying.", error.status === 403 ? 403 : 503);
    }
    throw error;
  }
}
