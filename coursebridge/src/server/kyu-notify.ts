import "server-only";
import { createHmac } from "node:crypto";

export type KyuChange = { classId: string } | { studentId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Signs `timestamp.body` with the secret shared with Kyu. */
export function signKyuChange(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/**
 * Tells Kyu that a class or a student changed so their Kyu accounts sync now instead of on the next poll.
 * Sent shortly after the calling transaction commits; never throws and never delays the caller.
 * A no-op unless KYU_SYNC_WEBHOOK_URL and KYU_SYNC_WEBHOOK_SECRET are configured.
 */
export function notifyKyu(change: KyuChange): void {
  const url = process.env.KYU_SYNC_WEBHOOK_URL;
  const secret = process.env.KYU_SYNC_WEBHOOK_SECRET;
  const id = "classId" in change ? change.classId : change.studentId;
  if (!url || !secret || secret.length < 32 || !UUID.test(id)) return;
  setTimeout(() => {
    const body = JSON.stringify(change);
    const timestamp = String(Date.now());
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CourseBridge-Timestamp": timestamp, "X-CourseBridge-Signature": signKyuChange(secret, timestamp, body) },
      body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
    }).catch(() => {});
  }, 750).unref?.();
}
