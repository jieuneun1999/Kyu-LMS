"use client";

import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { NavSettingsIcon, NavSignOutIcon, NavTeachingIcon, NavHomeIcon } from "@/components/atoms";
import { useStudent } from "@/components/auth/student-provider";
import { signOut } from "@/server/auth/actions";
import type { AuthFormState } from "@/lib/auth/validation";
import { cn } from "@/lib/utils";

export interface AccountPopoverProps {
  variant: "desktop" | "mobile";
  isRouteActive?: boolean;
  triggerClassName?: string;
  triggerContent?: React.ReactNode;
  ariaLabel?: string;
  onOpenChange?: (open: boolean) => void;
}

const OPEN_EASE = [0.22, 1, 0.36, 1] as const;
const CLOSE_EASE = [0.4, 0, 1, 1] as const;

export function AccountPopover({
  variant,
  isRouteActive,
  triggerClassName,
  triggerContent,
  ariaLabel,
  onOpenChange,
}: AccountPopoverProps) {
  const student = useStudent();
  const pathname = usePathname();
  const menuId = useId();
  const shouldReduceMotion = useReducedMotion();

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const prevOpenRef = useRef(false);
  const openedByKeyboardRef = useRef(false);

  const [state, action, pending] = useActionState<AuthFormState>(signOut, {
    status: "idle",
  });

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    if (open) {
      setOpen(false);
    }
  }

  useEffect(() => {
    if (prevOpenRef.current !== open) {
      prevOpenRef.current = open;
      onOpenChange?.(open);
    }
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      openedByKeyboardRef.current = false;
      return;
    }
    if (!openedByKeyboardRef.current) return;
    const frame = requestAnimationFrame(() => {
      openedByKeyboardRef.current = false;
      menuRef.current
        ?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')
        ?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  function handleMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!open) return;

    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not([disabled])'
      )
    );
    if (items.length === 0) return;

    const currentIndex = items.findIndex(
      (item) => item === document.activeElement
    );

    switch (event.key) {
      case "ArrowDown": {
        event.preventDefault();
        const nextIndex =
          currentIndex === -1 ? 0 : (currentIndex + 1) % items.length;
        items[nextIndex]?.focus();
        break;
      }
      case "ArrowUp": {
        event.preventDefault();
        const prevIndex =
          currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
        items[prevIndex]?.focus();
        break;
      }
      case "Home": {
        event.preventDefault();
        items[0]?.focus();
        break;
      }
      case "End": {
        event.preventDefault();
        items[items.length - 1]?.focus();
        break;
      }
      case "Tab": {
        setOpen(false);
        break;
      }
    }
  }

  return (
    <div
      ref={containerRef}
      onKeyDown={handleMenuKeyDown}
      className={cn(
        "relative",
        variant === "mobile"
          ? "flex-1 h-full flex items-center justify-center"
          : "inline-flex"
      )}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          openedByKeyboardRef.current = event.detail === 0;
          setOpen((prev) => !prev);
        }}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            openedByKeyboardRef.current = true;
            setOpen(true);
          }
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-current={variant === "mobile" && isRouteActive ? "page" : undefined}
        aria-label={
          ariaLabel ??
          (variant === "desktop"
            ? `Account menu (${student.fullName})`
            : "Settings and account menu")
        }
        className={cn("cursor-pointer", triggerClassName)}
      >
        {triggerContent ?? student.initials}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label="Account actions"
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 6 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: {
                duration: shouldReduceMotion ? 0.08 : 0.16,
                ease: OPEN_EASE,
              },
            }}
            exit={{
              opacity: 0,
              y: shouldReduceMotion ? 0 : 5,
              transition: {
                duration: shouldReduceMotion ? 0.06 : 0.12,
                ease: CLOSE_EASE,
              },
            }}
            style={
              variant === "mobile"
                ? { boxShadow: "var(--mobile-nav-popover-shadow)" }
                : undefined
            }
            className={cn(
              "z-[55] max-w-[calc(100vw-24px)] rounded-xl border text-textPrimary overflow-hidden",
              variant === "desktop"
                ? "w-[212px] border-border bg-surface shadow-lg shadow-black/10 dark:shadow-black/40 absolute left-full bottom-0 ml-2.5"
                : "w-[168px] border-mobile-nav-popover-border bg-mobile-nav-popover-surface absolute bottom-[calc(100%+26px)] right-0"
            )}
          >
            {variant === "desktop" && (
              <div className="border-b border-border/70 px-3 py-2">
                <p className="text-xs font-semibold text-textPrimary truncate">
                  {student.fullName}
                </p>
                {student.email ? (
                  <p className="text-[11px] text-textSecondary truncate">
                    {student.email}
                  </p>
                ) : null}
              </div>
            )}

            <div className="p-1.5 space-y-0.5">
              {student.canTeach && student.hasStudentCourses && (
                <Link
                  href={pathname === "/teacher" || pathname.startsWith("/teacher/") ? "/home" : "/teacher"}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="group flex w-full min-h-[40px] md:min-h-[36px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-textPrimary hover:bg-hover focus-visible:outline-none focus-visible:bg-hover focus-visible:ring-2 focus-visible:ring-primary transition-colors"
                >
                  {pathname === "/teacher" || pathname.startsWith("/teacher/") ? (
                    <>
                      <NavHomeIcon className="h-[18px] w-[18px] shrink-0" />
                      <span>Student workspace</span>
                    </>
                  ) : (
                    <>
                      <NavTeachingIcon className="h-[18px] w-[18px] shrink-0" />
                      <span>Teacher workspace</span>
                    </>
                  )}
                </Link>
              )}
              <Link
                href="/settings"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="group flex w-full min-h-[40px] md:min-h-[36px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-textPrimary hover:bg-hover focus-visible:outline-none focus-visible:bg-hover focus-visible:ring-2 focus-visible:ring-primary transition-colors"
              >
                <NavSettingsIcon className="h-[18px] w-[18px] shrink-0" />
                <span>Settings</span>
              </Link>

              <form action={action}>
                <button
                  type="submit"
                  role="menuitem"
                  disabled={pending}
                  className="group flex w-full min-h-[40px] md:min-h-[36px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-danger hover:bg-danger-bg focus-visible:outline-none focus-visible:bg-danger-bg focus-visible:ring-2 focus-visible:ring-danger transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <NavSignOutIcon className="h-[18px] w-[18px] shrink-0" />
                  <span>{pending ? "Signing out..." : "Sign out"}</span>
                </button>
                {state.status === "error" && (
                  <p role="alert" className="px-2.5 py-1.5 text-[11px] text-danger">
                    {state.message}
                  </p>
                )}
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
