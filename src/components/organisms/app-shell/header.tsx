"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SoftFolderIcon, SoftSearchIcon, SoftSparkleIcon } from "@/components/atoms";
import { useUIStore } from "@/stores/ui-store";

export function Header() {
  const pathname = usePathname();
  const { setSearchOpen, setAIDrawerOpen } = useUIStore();

  const getBreadcrumbs = () => {
    if (pathname === "/home") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <span className="font-medium text-ink">Academic Hub</span>
          <span className="text-faint">/</span>
          <span className="text-muted">Home</span>
        </div>
      );
    }
    if (pathname === "/work") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <span className="font-medium text-ink">Academic Hub</span>
          <span className="text-faint">/</span>
          <span className="text-muted">My Work</span>
        </div>
      );
    }
    if (pathname.startsWith("/work/")) {
      return (
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <Link href="/work" className="hover:text-ink">
            &lt; My Work
          </Link>
          <span className="text-faint">/</span>
          <span className="truncate text-ink font-medium">Assignment Detail</span>
        </div>
      );
    }
    if (pathname === "/courses") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <span className="font-medium text-ink">Academic Hub</span>
          <span className="text-faint">/</span>
          <span className="text-muted">Courses</span>
        </div>
      );
    }
    if (pathname.startsWith("/courses/")) {
      return (
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <Link href="/courses" className="hover:text-ink">
            &lt; Courses
          </Link>
          <span className="text-faint">/</span>
          <span className="text-ink font-medium">Course Workspace</span>
        </div>
      );
    }
    if (pathname === "/updates") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <span className="font-medium text-ink">Academic Hub</span>
          <span className="text-faint">/</span>
          <span className="text-muted">Updates</span>
        </div>
      );
    }
    if (pathname === "/settings") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <span className="font-medium text-ink">Academic Hub</span>
          <span className="text-faint">/</span>
          <span className="text-muted">Settings</span>
        </div>
      );
    }
    return (
      <div className="text-xs text-muted">
        <span>Academic Hub</span>
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-slate-100 bg-white/95 px-6 md:px-10 backdrop-blur-md">
      {/* Desktop Breadcrumb */}
      <div className="hidden md:flex items-center gap-3">
        {getBreadcrumbs()}
      </div>

      {/* Mobile Brand */}
      <div className="flex items-center gap-2 md:hidden">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-accent-primary)] text-white shadow-2xs">
          <SoftFolderIcon className="h-4 w-4" />
        </div>
        <span className="text-xs font-bold text-ink">QCU Academic Hub</span>
      </div>

      {/* Search Input Bar (Desktop: exact pill from Page 1) */}
      <div className="hidden md:flex items-center">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex w-80 items-center justify-between rounded-xl border border-hairline bg-surface-subtle px-3.5 py-1.5 text-xs text-faint transition-all hover:border-muted hover:text-muted focus-visible:outline-hidden"
        >
          <div className="flex items-center gap-2">
            <SoftSearchIcon className="h-3.5 w-3.5 text-faint" />
            <span>Search courses, assignments, updates...</span>
          </div>
          <kbd className="rounded border border-hairline bg-surface px-1.5 py-0.5 text-[10px] font-mono text-faint">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Mobile Right Actions */}
      <div className="flex items-center gap-1 md:hidden">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink"
          aria-label="Search"
        >
          <SoftSearchIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setAIDrawerOpen(true)}
          className="rounded-lg p-2 text-[var(--color-accent-primary)] hover:bg-canvas"
          aria-label="Ask AI Assistant"
        >
          <SoftSparkleIcon className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
