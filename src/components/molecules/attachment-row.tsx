"use client";

import { cn } from "@/lib/utils";
import {
  SoftFileTextIcon,
  SoftCloseIcon,
  SoftSpinnerIcon,
  SoftCheckCircleIcon,
  SoftAlertCircleIcon,
} from "@/components/atoms";
import type { AttachedFile } from "@/features/submissions/types";

interface AttachmentRowProps {
  file: AttachedFile;
  onRemove?: (fileId: string) => void;
  className?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const STATE_CONFIG = {
  ready: { icon: SoftFileTextIcon, label: "Ready to upload", color: "text-muted" },
  uploading: { icon: SoftSpinnerIcon, label: "Uploading...", color: "text-link" },
  attached: { icon: SoftCheckCircleIcon, label: "Attached", color: "text-success" },
  failed: { icon: SoftAlertCircleIcon, label: "Failed", color: "text-danger" },
} as const;

export function AttachmentRow({ file, onRemove, className }: AttachmentRowProps) {
  const config = STATE_CONFIG[file.state];
  const StateIcon = config.icon;

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm shadow-2xs",
        className
      )}
    >
      <SoftFileTextIcon className="h-4 w-4 shrink-0 text-textTertiary" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-textPrimary">{file.name}</p>
        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="text-faint">{formatFileSize(file.size)}</span>
          <span className="text-textTertiary">·</span>
          <span className={cn("font-medium", config.color)}>{config.label}</span>
        </div>
      </div>

      <StateIcon
        className={cn(
          "h-4 w-4 shrink-0",
          config.color,
          file.state === "uploading" && "animate-spin"
        )}
      />

      {file.state === "ready" && onRemove && (
        <button
          type="button"
          onClick={() => onRemove(file.id)}
          className="shrink-0 rounded-lg p-1 text-textTertiary transition-colors hover:bg-button-secondary hover:text-textPrimary focus-visible:outline-hidden cursor-pointer"
          aria-label={`Remove ${file.name}`}
        >
          <SoftCloseIcon className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
