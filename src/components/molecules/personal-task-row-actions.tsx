"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { AcademicItem } from "@/features/academic-items/types";
import { isPersonalTask } from "@/features/academic-items/work-status";
import { cn } from "@/lib/utils";

const SWIPE_TRAY_WIDTH = 136;
const SWIPE_SNAP_THRESHOLD = -56;

function VerticalEllipsisIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <circle cx="8" cy="3.25" r="1.35" />
      <circle cx="8" cy="8" r="1.35" />
      <circle cx="8" cy="12.75" r="1.35" />
    </svg>
  );
}

function EditPencilIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M11.4 2.6a1.4 1.4 0 0 1 2 2L5.5 12.5 2.5 13.5l1-3 7.9-7.9Z" />
      <path d="M9.9 4.1 11.9 6.1" />
    </svg>
  );
}

function DeleteTrashIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M2.5 4.25h11" />
      <path d="M6 2.5h4" />
      <path d="M4.25 4.25v8.25a1.25 1.25 0 0 0 1.25 1.25h5a1.25 1.25 0 0 0 1.25-1.25V4.25" />
      <path d="M6.5 7v4" />
      <path d="M9.5 7v4" />
    </svg>
  );
}

interface PersonalTaskMenuProps {
  item: AcademicItem;
  onEdit: (itemId: string) => void;
  onRequestDelete: (item: AcademicItem) => void;
  disabled?: boolean;
  className?: string;
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  placement: "top" | "bottom";
}

/**
 * Portal-rendered 3-dot vertical ellipsis action menu for personal tasks.
 * Never clipped by overflow-hidden table containers and only renders for personal tasks.
 */
export function PersonalTaskMenu({
  item,
  onEdit,
  onRequestDelete,
  disabled = false,
  className,
}: PersonalTaskMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isPersonal = isPersonalTask(item);

  const computePosition = useCallback((): MenuPosition | null => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return null;

    const rect = trigger.getBoundingClientRect();
    const menuWidth = 164;
    const estimatedHeight = 88;
    const gap = 6;
    const pad = 8;

    const spaceBelow = window.innerHeight - rect.bottom;
    const flipUp =
      spaceBelow < estimatedHeight + gap + pad &&
      rect.top > estimatedHeight + gap + pad;

    const left = Math.max(
      pad,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - pad)
    );

    if (flipUp) {
      return {
        bottom: window.innerHeight - rect.top + gap,
        left,
        placement: "top",
      };
    }

    return {
      top: rect.bottom + gap,
      left,
      placement: "bottom",
    };
  }, []);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  useEffect(() => {
    if (!open || !isPersonal) return;

    const frame = requestAnimationFrame(() => {
      itemRefs.current[0]?.focus();
    });

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        closeMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        return;
      }

      if (event.key === "Tab") {
        closeMenu(false);
        return;
      }

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const items = itemRefs.current.filter(
          (el): el is HTMLButtonElement => Boolean(el)
        );
        if (items.length === 0) return;
        const currentIndex = items.indexOf(
          document.activeElement as HTMLButtonElement
        );
        const delta = event.key === "ArrowDown" ? 1 : -1;
        const nextIndex =
          currentIndex === -1
            ? 0
            : (currentIndex + delta + items.length) % items.length;
        items[nextIndex]?.focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        itemRefs.current[0]?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        const items = itemRefs.current.filter(
          (el): el is HTMLButtonElement => Boolean(el)
        );
        items[items.length - 1]?.focus();
      }
    };

    const handleViewportChange = () => {
      const nextPos = computePosition();
      if (nextPos) {
        setPosition(nextPos);
      } else {
        closeMenu(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [open, isPersonal, closeMenu, computePosition]);

  if (!isPersonal) return null;

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    if (open) {
      closeMenu(false);
      return;
    }
    const nextPos = computePosition();
    if (nextPos) {
      setPosition(nextPos);
      setOpen(true);
    }
  };

  const portalMenu =
    open && position && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${item.title}`}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              top: position.top,
              bottom: position.bottom,
              left: position.left,
            }}
            className={cn(
              "fixed z-[65] min-w-[164px] rounded-xl border border-border bg-surface p-1 shadow-lg",
              position.placement === "top" ? "origin-bottom-right" : "origin-top-right"
            )}
          >
            <button
              ref={(el) => {
                itemRefs.current[0] = el;
              }}
              type="button"
              role="menuitem"
              disabled={disabled}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                closeMenu(false);
                onEdit(item.id);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-textPrimary transition-colors hover:bg-canvas focus:bg-canvas focus:outline-hidden disabled:opacity-50 cursor-pointer"
            >
              <EditPencilIcon className="h-3.5 w-3.5 shrink-0 text-textSecondary" />
              <span>Edit task</span>
            </button>
            <button
              ref={(el) => {
                itemRefs.current[1] = el;
              }}
              type="button"
              role="menuitem"
              disabled={disabled}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                closeMenu(false);
                onRequestDelete(item);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-danger transition-colors hover:bg-danger-bg/60 focus:bg-danger-bg/60 focus:outline-hidden disabled:opacity-50 cursor-pointer"
            >
              <DeleteTrashIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Delete task</span>
            </button>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        data-no-swipe="true"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={handleToggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Task actions for ${item.title}`}
        title="Task actions"
        className={cn(
          "relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-textTertiary transition-colors hover:bg-button-secondary hover:text-textPrimary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring/40 disabled:opacity-40 cursor-pointer after:content-[''] after:absolute after:-inset-1.5",
          open && "bg-button-secondary text-textPrimary",
          className
        )}
      >
        <VerticalEllipsisIcon className="h-4 w-4" />
      </button>
      {portalMenu}
    </>
  );
}

interface PersonalTaskSwipeRowProps {
  item: AcademicItem;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (itemId: string) => void;
  onRequestDelete: (item: AcademicItem) => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Mobile horizontal swipe-left container for personal tasks with Edit & Delete reveal tray.
 * Preserves vertical scroll (`touch-action: pan-y`) and guards accidental clicks after swipes.
 */
export function PersonalTaskSwipeRow({
  item,
  isOpen,
  onOpenChange,
  onEdit,
  onRequestDelete,
  disabled = false,
  className,
  children,
}: PersonalTaskSwipeRowProps) {
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startOffset: number;
    axis: "pending" | "horizontal" | "vertical";
    currentOffset: number;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
      }
    };
  }, []);

  if (!isPersonalTask(item)) {
    return <div className={className}>{children}</div>;
  }

  const isDragging = dragOffset !== null;
  const translateX = isDragging ? dragOffset : isOpen ? -SWIPE_TRAY_WIDTH : 0;
  const isTrayVisible = translateX < 0 || isOpen || isDragging;

  const scheduleClearSuppress = () => {
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current);
    }
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 180);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest("button, [data-no-swipe='true']")) return;

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startOffset: translateX,
      axis: "pending",
      currentOffset: translateX,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId || state.axis === "vertical") {
      return;
    }

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (state.axis === "pending") {
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) {
        state.axis = "vertical";
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        state.axis = "horizontal";
        suppressClickRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic events
        }
      } else {
        return;
      }
    }

    const nextOffset = Math.max(-SWIPE_TRAY_WIDTH, Math.min(0, state.startOffset + dx));
    state.currentOffset = nextOffset;
    setDragOffset(nextOffset);
  };

  const finishGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    const wasHorizontal = state.axis === "horizontal";
    const finalOffset = state.currentOffset;
    dragRef.current = null;

    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    setDragOffset(null);

    if (wasHorizontal) {
      onOpenChange(finalOffset < SWIPE_SNAP_THRESHOLD);
      scheduleClearSuppress();
    }
  };

  return (
    <div
      data-swipe-row-id={item.id}
      className={cn("relative overflow-hidden", className)}
    >
      {/* Screen-reader / keyboard-focus-only toggle so mobile has zero visible ellipsis */}
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpenChange(!isOpen);
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:right-2 focus:top-2 focus:z-20 focus:rounded-lg focus:border focus:border-border focus:bg-surface focus:px-2.5 focus:py-1 focus:text-xs focus:font-semibold focus:text-textPrimary focus:shadow-md focus:outline-hidden focus:ring-2 focus:ring-primary"
      >
        {isOpen ? `Close actions for ${item.title}` : `Manage actions for ${item.title}`}
      </button>

      {/* Right-side Edit & Delete tray */}
      <div
        aria-hidden={!isOpen}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "absolute inset-y-0 right-0 flex w-[136px] items-stretch",
          isTrayVisible ? "visible" : "invisible"
        )}
      >
        <button
          type="button"
          tabIndex={isOpen ? 0 : -1}
          disabled={disabled}
          aria-label={`Edit ${item.title}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenChange(false);
            onEdit(item.id);
          }}
          className="flex flex-1 flex-col items-center justify-center gap-1 bg-button-secondary text-[11px] font-semibold text-textPrimary transition-colors hover:bg-hover active:bg-pressed disabled:opacity-50 cursor-pointer"
        >
          <EditPencilIcon className="h-4 w-4" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          tabIndex={isOpen ? 0 : -1}
          disabled={disabled}
          aria-label={`Delete ${item.title}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenChange(false);
            onRequestDelete(item);
          }}
          className="flex flex-1 flex-col items-center justify-center gap-1 bg-danger text-[11px] font-semibold text-white transition-all hover:brightness-110 active:brightness-95 disabled:opacity-50 cursor-pointer"
        >
          <DeleteTrashIcon className="h-4 w-4" />
          <span>Delete</span>
        </button>
      </div>

      {/* Sliding foreground card surface */}
      <div
        data-personal-swipe-surface="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishGesture}
        onPointerCancel={finishGesture}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onClick={(e) => {
          if (isOpen) {
            e.preventDefault();
            e.stopPropagation();
            onOpenChange(false);
          }
        }}
        style={{
          transform: `translateX(${translateX}px)`,
          touchAction: "pan-y",
        }}
        className={cn(
          "relative z-10 bg-surface",
          isDragging
            ? "transition-none"
            : "transition-[transform] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        )}
      >
        {children}
      </div>
    </div>
  );
}

interface PersonalTaskDeleteDialogProps {
  item: AcademicItem | null;
  isDeleting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation modal before deleting a personal task.
 */
export function PersonalTaskDeleteDialog({
  item,
  isDeleting,
  error,
  onCancel,
  onConfirm,
}: PersonalTaskDeleteDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!item) return;

    const previousActive = document.activeElement;
    cancelButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (!isDeleting) {
          event.preventDefault();
          onCancel();
        }
        return;
      }

      if (event.key === "Tab") {
        const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
          "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"
        );
        if (!focusables?.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousActive instanceof HTMLElement) {
        previousActive.focus();
      }
    };
  }, [item, isDeleting, onCancel]);

  if (!item || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-personal-task-title"
      aria-describedby="delete-personal-task-desc"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-ink/30 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-hairline bg-surface p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-danger-bg text-danger">
            <DeleteTrashIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              id="delete-personal-task-title"
              className="text-base font-bold tracking-tight text-ink"
            >
              Delete personal task?
            </h3>
            <p
              id="delete-personal-task-desc"
              className="mt-1 text-xs text-muted leading-relaxed break-words"
            >
              This removes <span className="font-semibold text-ink">&ldquo;{item.title}&rdquo;</span> from Kyu. This action cannot be undone.
            </p>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-danger-border bg-danger-bg px-3 py-2 text-xs font-medium text-danger"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap-reverse sm:flex-row items-center justify-end gap-2.5 pt-3 border-t border-hairline">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-muted transition-colors hover:bg-canvas hover:text-ink disabled:opacity-40 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="min-h-[44px] flex-1 sm:flex-initial rounded-xl bg-danger px-5 py-2 text-xs font-bold text-white shadow-xs transition-all hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {isDeleting ? "Deleting…" : "Confirm delete"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
