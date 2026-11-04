"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SoftHomeIcon,
  SoftTaskIcon,
  SoftFolderIcon,
  SoftBellIcon,
} from "@/components/atoms";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";

const TABS = [
  { label: "Home", href: "/home", icon: SoftHomeIcon },
  { label: "My Work", href: "/work", icon: SoftTaskIcon },
  { label: "Courses", href: "/courses", icon: SoftFolderIcon },
  { label: "Updates", href: "/updates", icon: SoftBellIcon },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const { events } = useAcademicStore();
  const unreadCount = events.filter((e) => !e.isRead).length;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex h-[var(--bottom-nav-height)] items-center justify-around border-t border-[var(--color-sidebar-border)] bg-[var(--color-sidebar-bg)] px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive =
          pathname === tab.href ||
          (tab.href !== "/home" && pathname.startsWith(tab.href));

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "relative flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded-xl px-3 py-1 transition-all",
              isActive
                ? "bg-[var(--color-accent-primary)] text-white shadow-xs"
                : "text-[var(--color-sidebar-muted)] hover:text-white"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="mt-0.5 text-[10px] font-semibold leading-none">
              {tab.label}
            </span>

            {/* Notification Badge on Updates */}
            {tab.label === "Updates" && unreadCount > 0 && !isActive && (
              <span className="absolute top-1 right-3 h-2 w-2 rounded-full bg-[var(--color-accent-primary)]" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
