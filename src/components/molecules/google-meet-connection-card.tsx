"use client";

import { useState } from "react";
import { SoftCheckIcon, SoftCloseIcon, SoftVideoIcon } from "@/components/atoms";
import {
  MEET_PREVIEW_OPTIONS,
  MEET_STATE_META,
  type MeetConnectionState,
  type MeetPreviewChoice,
} from "@/features/lectures/meet-connection";
import { cn } from "@/lib/utils";

export interface GoogleMeetConnectionCardProps {
  initialState?: MeetConnectionState;
  connectedAccountName?: string | null;
  lastCheckedAt?: string | null;
  backendAvailable?: boolean;
  onConnect?: () => Promise<void> | void;
  onCheckStatus?: () => Promise<void> | void;
  onDisconnect?: () => Promise<void> | void;
}

const PREVIEW_CHECKED_LABEL = "Nov 18, 2026, 9:41 AM · Manila (preview)";

export function GoogleMeetConnectionCard({
  initialState = "not_connected",
  connectedAccountName = null,
  lastCheckedAt = null,
  backendAvailable = false,
  onConnect,
  onCheckStatus,
  onDisconnect,
}: GoogleMeetConnectionCardProps) {
  const [liveState, setLiveState] = useState<MeetConnectionState>(initialState);
  const [previewChoice, setPreviewChoice] = useState<MeetPreviewChoice | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const isPreview = previewChoice !== null;
  const activeState: MeetConnectionState = isPreview
    ? previewChoice === "confirm"
      ? "connected"
      : previewChoice
    : liveState;
  const showConfirm = confirmDisconnect || previewChoice === "confirm";
  const meta = MEET_STATE_META[activeState];

  const handlePreviewSelect = (value: string) => {
    setNotice(null);
    if (value === "live") {
      setPreviewChoice(null);
      setConfirmDisconnect(false);
      return;
    }
    const next = value as MeetPreviewChoice;
    setPreviewChoice(next);
    setConfirmDisconnect(next === "confirm");
  };

  const handleConnect = async () => {
    setNotice(null);
    if (isPreview) {
      setPreviewChoice("connected");
      setConfirmDisconnect(false);
      setNotice(
        "Design preview only — real Google Meet authorization opens Google’s consent screen once backend OAuth is configured."
      );
      return;
    }
    if (!backendAvailable || !onConnect) {
      setNotice(
        "Google Meet OAuth is not yet enabled on this server. Your lecture notes and bookmarks remain available."
      );
      return;
    }
    setLiveState("checking");
    await onConnect();
  };

  const handleCheck = async () => {
    setNotice(null);
    if (isPreview) {
      setNotice("Preview state checked — no live Google Meet API request was sent.");
      return;
    }
    if (!backendAvailable || !onCheckStatus) {
      setNotice(
        "Google Meet backend status endpoint is not yet connected on this server."
      );
      return;
    }
    setLiveState("checking");
    await onCheckStatus();
  };

  const handleConfirmDisconnect = async () => {
    setNotice(null);
    if (isPreview) {
      setPreviewChoice("not_connected");
      setConfirmDisconnect(false);
      setNotice("Preview reset to Not connected. Lecture notes and bookmarks stay in Kyu.");
      return;
    }
    if (backendAvailable && onDisconnect) {
      await onDisconnect();
    }
    setConfirmDisconnect(false);
    setLiveState("not_connected");
    setNotice("Google Meet disconnected. Lecture notes and bookmarks stay in Kyu.");
  };

  const handleCancelDisconnect = () => {
    setConfirmDisconnect(false);
    if (previewChoice === "confirm") {
      setPreviewChoice("connected");
    }
  };

  const buttonClass =
    "min-h-[44px] rounded-xl border border-border px-4 py-2.5 text-xs font-bold disabled:opacity-50 disabled:cursor-wait hover:opacity-90 transition-colors cursor-pointer";

  return (
    <section
      aria-label="Google Meet connection"
      aria-busy={meta.busy}
      className={cn(
        "rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-5 space-y-4 shadow-2xs",
        isPreview && "ring-2 ring-primary/30"
      )}
    >
      {/* Header matching GoogleConnectionCard */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white p-2 text-[#3C4043] shadow-2xs">
            <SoftVideoIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-textPrimary flex items-center flex-wrap gap-1.5">
              <span>Google Meet</span>
              <span className="inline-flex items-center rounded-full bg-today-band px-2 py-0.5 text-[10px] font-bold text-link">
                New
              </span>
            </h3>
            <p className="text-xs text-textSecondary">
              Meeting records and available lecture transcripts
            </p>
          </div>
        </div>

        <span
          role="status"
          className="inline-flex items-center rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-semibold text-textSecondary"
        >
          {meta.busy && (
            <span className="mr-1.5 inline-block h-3 w-3 animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none" />
          )}
          <span>{meta.chipLabel}</span>
        </span>
      </div>

      {/* Body */}
      <div className="space-y-2.5 border-t border-border pt-3 text-xs text-textSecondary">
        {meta.showAccount && (
          <p className="break-words">
            Google account:{" "}
            <strong className="font-semibold text-textPrimary">
              {connectedAccountName ?? "Example student account (design preview)"}
            </strong>
          </p>
        )}

        <p>
          Connect your Google account to access supported meeting records and available transcripts.
        </p>

        {/* Capability Comparison Boxes */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-[10px] border border-border bg-surface p-2.5 text-[11px] leading-relaxed">
            <span className="mb-0.5 flex items-center gap-1.5 font-bold text-success">
              <SoftCheckIcon className="h-3 w-3" />
              <span>Kyu can</span>
            </span>
            <span>
              See meetings linked to your courses and open transcripts you already have access to.
            </span>
          </div>
          <div className="rounded-[10px] border border-border bg-surface p-2.5 text-[11px] leading-relaxed">
            <span className="mb-0.5 flex items-center gap-1.5 font-bold text-textSecondary">
              <SoftCloseIcon className="h-3 w-3" />
              <span>Kyu never</span>
            </span>
            <span>
              Records audio, captures live captions, or joins a meeting for you.
            </span>
          </div>
        </div>

        <p className="text-[11px] text-textTertiary leading-relaxed">
          Connecting Google Classroom doesn’t connect Google Meet. Transcripts exist only when the meeting organizer turned them on.
        </p>

        {activeState === "permissions_required" && (
          <div
            role="status"
            className="rounded-xl border border-warning-border bg-warning-bg p-3 text-[11px] leading-relaxed text-warning space-y-0.5"
          >
            <strong className="block text-xs font-bold">
              Transcript access not granted
            </strong>
            <p>
              You allowed meeting records but not transcripts. Grant access so Kyu can check for transcripts after each lecture.
            </p>
          </div>
        )}

        {activeState === "reconnect_required" && (
          <div
            role="alert"
            className="rounded-xl border border-danger-border bg-danger-bg p-3 text-[11px] leading-relaxed text-danger space-y-0.5"
          >
            <strong className="block text-xs font-bold">Reconnect required</strong>
            <p>
              Google sign-in expired or access was removed. Your notes are safe; reconnect to check transcripts again.
            </p>
          </div>
        )}

        {activeState === "transcripts_unavailable" && (
          <div
            role="status"
            className="rounded-xl border border-info-border bg-info-bg p-3 text-[11px] leading-relaxed text-info space-y-0.5"
          >
            <strong className="block text-xs font-bold">
              Transcript access unavailable
            </strong>
            <p>
              Your account is connected, but your school or the meeting organizer hasn’t made transcripts available to you. Notes still work.
            </p>
          </div>
        )}

        {activeState === "connected" && (
          <p className="text-[11px]">
            Last checked: {lastCheckedAt ?? PREVIEW_CHECKED_LABEL}
          </p>
        )}

        {!backendAvailable && !isPreview && !notice && (
          <p className="text-[11px] text-textTertiary">
            Google Meet authorization backend is not yet enabled on this server.
          </p>
        )}

        {notice && (
          <p role="status" className="text-textPrimary font-medium">
            {notice}
          </p>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        {meta.canConnect && (
          <button
            type="button"
            disabled={meta.busy}
            onClick={() => void handleConnect()}
            className={cn(buttonClass, "flex-1 basis-full sm:basis-auto bg-primary text-primary-text")}
          >
            Connect Google Meet
          </button>
        )}
        {meta.canGrantTranscripts && (
          <button
            type="button"
            disabled={meta.busy}
            onClick={() => void handleConnect()}
            className={cn(buttonClass, "flex-1 basis-full sm:basis-auto bg-primary text-primary-text")}
          >
            Grant transcript access
          </button>
        )}
        {meta.canReconnect && (
          <button
            type="button"
            disabled={meta.busy}
            onClick={() => void handleConnect()}
            className={cn(buttonClass, "flex-1 basis-full sm:basis-auto bg-primary text-primary-text")}
          >
            Reconnect Google Meet
          </button>
        )}
        {meta.canDisconnect && (
          <button
            type="button"
            disabled={meta.busy}
            onClick={() => setConfirmDisconnect(true)}
            className={cn(buttonClass, "bg-surface text-textPrimary")}
          >
            Disconnect
          </button>
        )}
        <button
          type="button"
          disabled={meta.busy}
          onClick={() => void handleCheck()}
          className={cn(buttonClass, "bg-surface text-textPrimary")}
        >
          Check status
        </button>
      </div>

      {/* Disconnect confirmation dialog */}
      {showConfirm && (
        <div
          role="alertdialog"
          aria-label="Confirm disconnect"
          className="rounded-xl border border-border bg-surface p-3 space-y-3 text-xs"
        >
          <p className="text-textPrimary leading-relaxed">
            Disconnect Google Meet? Your lecture notes and bookmarks stay in Kyu. Transcripts won’t be checked until you reconnect.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={meta.busy}
              onClick={() => void handleConfirmDisconnect()}
              className={cn(buttonClass, "bg-surface text-danger")}
            >
              Confirm disconnect
            </button>
            <button
              type="button"
              disabled={meta.busy}
              onClick={handleCancelDisconnect}
              className={cn(buttonClass, "bg-surface text-textPrimary")}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Clearly labeled design-preview state switcher */}
      <div
        aria-label="Design preview state switcher, not live Google Meet data"
        className="flex flex-col gap-2 rounded-xl border border-dashed border-divider-dash bg-surface/60 px-3 py-2 text-[11px] text-textSecondary"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-bold tracking-[0.06em] text-textPrimary uppercase">
            DESIGN PREVIEW · UI STATES
          </span>
          <span className="text-[10px] text-textTertiary">
            {isPreview ? "Simulated preview state" : "Honest student default"}
          </span>
        </div>
        <select
          aria-label="Google Meet card preview state"
          value={previewChoice ?? "live"}
          onChange={(e) => handlePreviewSelect(e.target.value)}
          className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-textPrimary cursor-pointer"
        >
          <option value="live">Default (Not connected · unavailable)</option>
          {MEET_PREVIEW_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              Preview: {opt.label}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
