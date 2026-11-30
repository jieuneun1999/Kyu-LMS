"use client";

import { useState } from "react";
import { SoftAlertCircleIcon } from "@/components/atoms";
import { workspaceApi } from "@/features/personal-tasks/client";
import { isObject } from "@/features/personal-tasks/contract";
import type { StudentNames } from "@/features/teaching/submissions-client";

/** Explains missing student names and, when the professor can fix it, starts Google's class-list consent. */
export function StudentNamesNotice({ names, ownerId, courseId, itemId, consent = null }: {
  names: StudentNames; ownerId: string; courseId: string; itemId: string;
  /** How Google's consent ended, when the professor has just come back from it. */
  consent?: string | null;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (names === "shared") return null;

  async function allow() {
    setPending(true);
    setError(null);
    try {
      const query = new URLSearchParams({ mode: "roster", courseId, itemId });
      const result = await workspaceApi(ownerId, `/api/connections/google/authorize?${query}`, "POST", undefined, 20000);
      if (!isObject(result) || typeof result.authorizationUrl !== "string" ||
        new URL(result.authorizationUrl).origin !== "https://accounts.google.com") throw new Error("Google authorization could not be started.");
      window.location.assign(result.authorizationUrl);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Google authorization could not be started.");
      setPending(false);
    }
  }

  const declined = consent !== null && consent !== "names_shared";
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 text-xs text-textSecondary shadow-2xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-2.5">
        <SoftAlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-textTertiary" />
        <div className="space-y-1 leading-relaxed">
          {names === "permission" ? (
            <p>
              <span className="font-semibold text-textPrimary">Some student names are hidden.</span> Allow Kyu to view your class list
              to see everyone who submitted. Kyu can&apos;t change the list.
            </p>
          ) : (
            <p>Google Classroom didn&apos;t return the class list, so some names are missing. Refresh to try again.</p>
          )}
          {names === "permission" && declined && (
            <p role="status" className="text-warning">
              {consent === "wrong_account"
                ? "That's a different Google account. Choose the one already connected to Kyu."
                : "Google didn't share the class list. Try again and allow access to your class list."}
            </p>
          )}
          {error && <p role="alert" className="text-danger">{error}</p>}
        </div>
      </div>
      {names === "permission" && (
        <button type="button" onClick={() => void allow()} disabled={pending}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs transition-colors hover:bg-primary-hover disabled:opacity-50">
          {pending ? "Opening Google…" : "Show student names"}
        </button>
      )}
    </div>
  );
}
