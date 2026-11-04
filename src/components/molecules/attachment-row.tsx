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
  uploading: { icon: SoftSpinnerIcon, label: "Uploading...", color: "text-[#265dad]" },
  attached: { icon: SoftCheckCircleIcon, label: "Attached", color: "text-emerald-600" },
  failed: { icon: SoftAlertCircleIcon, label: "Failed", color: "text-rose-600" },
} as const;

export function AttachmentRow({ file, onRemove, className }: AttachmentRowProps) {
  const config = STATE_CONFIG[file.state];
  const StateIcon = config.icon;

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-2xs",
        className
      )}
    >
      <SoftFileTextIcon className="h-4 w-4 shrink-0 text-slate-400" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-gray-900">{file.name}</p>
        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="text-faint">{formatFileSize(file.size)}</span>
          <span className="text-slate-300">·</span>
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
          className="shrink-0 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-gray-900 focus-visible:outline-hidden cursor-pointer"
          aria-label={`Remove ${file.name}`}
        >
          <SoftCloseIcon className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
