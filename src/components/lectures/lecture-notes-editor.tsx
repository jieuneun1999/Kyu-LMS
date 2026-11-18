"use client";

import { useRef } from "react";
import { SoftBookmarkIcon, SoftClockIcon, SoftListIcon } from "@/components/atoms";
import type { SaveState } from "@/features/lectures/types";
import { cn } from "@/lib/utils";

interface LectureNotesEditorProps {
  notes: string;
  saveState: SaveState;
  saveLabel: string;
  onNotesChange: (next: string) => void;
  onCaretChange: (caret: number | null) => void;
  onToggleBullet: () => void;
  onInsertTimestamp: () => void;
  onBookmarkLine: () => void;
  onSaveNow: () => void;
}

export function LectureNotesEditor({
  notes,
  saveState,
  saveLabel,
  onNotesChange,
  onCaretChange,
  onToggleBullet,
  onInsertTimestamp,
  onBookmarkLine,
  onSaveNow,
}: LectureNotesEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const saveDisabled = saveState !== "dirty";

  const captureCaret = (el: HTMLTextAreaElement) => {
    onCaretChange(el.selectionStart ?? null);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      onSaveNow();
    }
  };

  const toolbarButtons = (
    <>
      <button
        type="button"
        onClick={onToggleBullet}
        title="Toggle a bullet on the current line"
        className="inline-flex min-h-[36px] sm:min-h-0 sm:h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-textSecondary transition-colors hover:bg-hover hover:text-textPrimary cursor-pointer whitespace-nowrap"
      >
        <SoftListIcon className="h-3.5 w-3.5" />
        <span>Bullet</span>
      </button>
      <button
        type="button"
        onClick={onInsertTimestamp}
        title="Insert the current time"
        className="inline-flex min-h-[36px] sm:min-h-0 sm:h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-textSecondary transition-colors hover:bg-hover hover:text-textPrimary cursor-pointer whitespace-nowrap"
      >
        <SoftClockIcon className="h-3.5 w-3.5" />
        <span>Time</span>
      </button>
      <button
        type="button"
        onClick={onBookmarkLine}
        title="Bookmark the line where your cursor is"
        className="inline-flex min-h-[36px] sm:min-h-0 sm:h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-textSecondary transition-colors hover:bg-hover hover:text-textPrimary cursor-pointer whitespace-nowrap"
      >
        <SoftBookmarkIcon className="h-3.5 w-3.5" />
        <span>Bookmark point</span>
      </button>
    </>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-2xs animate-in fade-in duration-200">
      {/* Editor Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5 sm:pl-5 sm:pr-3">
        <h2 className="flex items-center gap-2 text-[13px] font-bold text-textPrimary">
          <span>My lecture notes</span>
          <span className="hidden rounded-full border border-border/60 bg-button-secondary px-2.5 py-0.5 text-[10px] font-semibold text-textSecondary sm:inline-flex">
            Demo content
          </span>
        </h2>

        {/* Desktop toolbar */}
        <div
          role="toolbar"
          aria-label="Notes tools"
          className="hidden flex-wrap items-center gap-0.5 sm:flex"
        >
          {toolbarButtons}
        </div>

        {/* Mobile inline save status */}
        <span
          role="status"
          className={cn(
            "inline-flex items-center gap-1.5 text-[11px] font-semibold sm:hidden",
            saveState === "dirty"
              ? "text-warning"
              : saveState === "saved"
              ? "text-success"
              : "text-textTertiary"
          )}
        >
          {saveState === "saving" && (
            <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-border border-t-primary" />
          )}
          <span>{saveLabel}</span>
        </span>
      </div>

      {/* Mobile horizontal toolbar */}
      <div
        role="toolbar"
        aria-label="Notes tools"
        className="flex items-center gap-0.5 overflow-x-auto border-b border-border px-2 py-1.5 sm:hidden"
      >
        {toolbarButtons}
      </div>

      {/* Textarea */}
      <label htmlFor="lecture-notes-editor" className="sr-only">
        My lecture notes
      </label>
      <textarea
        ref={textareaRef}
        id="lecture-notes-editor"
        value={notes}
        spellCheck
        onChange={(e) => {
          captureCaret(e.currentTarget);
          onNotesChange(e.target.value);
        }}
        onSelect={(e) => captureCaret(e.currentTarget)}
        onKeyUp={(e) => captureCaret(e.currentTarget)}
        onClick={(e) => captureCaret(e.currentTarget)}
        onKeyDown={handleKeyDown}
        className="block min-h-[260px] w-full resize-y border-0 bg-transparent px-4 py-4 font-sans text-[15px] leading-[1.75] text-textPrimary outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 sm:min-h-[310px] sm:px-7 sm:py-5 sm:text-sm sm:leading-[1.8]"
      />

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-border bg-canvas/50 px-4 py-2.5 text-[11px] text-textTertiary sm:pl-5 sm:pr-3">
        <span className="hidden sm:inline">
          Prototype notes in browser storage · start a line with “• ” for a bullet · Ctrl S saves
        </span>
        <span className="sm:hidden">
          Demo content · stored in browser only
        </span>
        <button
          type="button"
          onClick={onSaveNow}
          disabled={saveDisabled}
          className="inline-flex min-h-[34px] items-center justify-center rounded-[10px] border border-border/80 bg-surface px-3 py-1.5 text-xs font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          Save notes
        </button>
      </div>
    </div>
  );
}
