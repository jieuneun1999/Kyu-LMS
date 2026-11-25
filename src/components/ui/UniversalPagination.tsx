"use client";

import React from "react";
import { SoftChevronLeftIcon, SoftChevronRightIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";

export interface UniversalPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  variant?: "standard" | "compact";
  totalItems?: number;
  itemsPerPage?: number;
  className?: string;
}

export function UniversalPagination({
  currentPage,
  totalPages,
  onPageChange,
  variant = "standard",
  totalItems,
  itemsPerPage,
  className,
}: UniversalPaginationProps) {
  if (totalPages <= 0) return null;

  // Safe page bounds
  const safePage = Math.max(1, Math.min(currentPage, totalPages));

  // Compute pagination range with ellipsis truncation for totalPages > 5
  const getPageItems = (): (number | "...")[] => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    // Near start
    if (safePage <= 3) {
      return [1, 2, 3, 4, "...", totalPages];
    }

    // Near end
    if (safePage >= totalPages - 2) {
      return [1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }

    // Middle
    return [1, "...", safePage - 1, safePage, safePage + 1, "...", totalPages];
  };

  const pages = getPageItems();

  // Helper for text indicator
  const getSummaryText = () => {
    if (totalItems !== undefined && itemsPerPage !== undefined && itemsPerPage > 0) {
      const start = (safePage - 1) * itemsPerPage + 1;
      const end = Math.min(safePage * itemsPerPage, totalItems);
      return `${start}-${end} of ${totalItems}`;
    }
    return `Page ${safePage} of ${totalPages}`;
  };

  const isPrevDisabled = safePage <= 1;
  const isNextDisabled = safePage >= totalPages;

  const handlePrev = () => {
    if (!isPrevDisabled) onPageChange(safePage - 1);
  };

  const handleNext = () => {
    if (!isNextDisabled) onPageChange(safePage + 1);
  };

  // Compact Variant (Used for constrained spaces like the right-side Materials docked card)
  if (variant === "compact") {
    return (
      <nav
        aria-label="Pagination"
        className={cn(
          "flex items-center justify-between w-full pt-1 border-t-0 text-xs",
          className
        )}
      >
        <span className="text-xs text-[var(--text-tertiary)] font-medium">
          {getSummaryText()}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrev}
            disabled={isPrevDisabled}
            aria-label="Previous page"
            className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <SoftChevronLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={isNextDisabled}
            aria-label="Next page"
            className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <SoftChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      </nav>
    );
  }

  // Standard Variant (Used for main surfaces like My Work and Course Folders)
  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex items-center justify-between w-full mt-6 pt-4 border-t border-slate-100 dark:border-white/5",
        className
      )}
    >
      {/* Previous Button */}
      <button
        type="button"
        onClick={handlePrev}
        disabled={isPrevDisabled}
        aria-label="Previous page"
        className="flex items-center justify-center w-9 h-9 sm:w-8 sm:h-8 rounded-full text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
      >
        <SoftChevronLeftIcon className="h-4 w-4" />
      </button>

      {/* Center Block: Mobile Condensation (sm:hidden) */}
      <span className="text-xs text-[var(--text-tertiary)] font-medium sm:hidden">
        {getSummaryText()}
      </span>

      {/* Center Block: Desktop Page Numbers with Truncation (hidden sm:flex) */}
      <div className="hidden sm:flex items-center gap-1">
        {pages.map((page, idx) => {
          if (page === "...") {
            return (
              <span
                key={`ellipsis-${idx}`}
                className="w-8 h-8 flex items-center justify-center text-sm font-medium text-[var(--text-tertiary)] select-none cursor-default"
                aria-hidden="true"
              >
                ...
              </span>
            );
          }

          const isActive = page === safePage;
          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              aria-current={isActive ? "page" : undefined}
              aria-label={`Page ${page}`}
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors",
                isActive
                  ? "bg-[var(--primary)] text-white shadow-sm cursor-default"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              )}
            >
              {page}
            </button>
          );
        })}
      </div>

      {/* Next Button */}
      <button
        type="button"
        onClick={handleNext}
        disabled={isNextDisabled}
        aria-label="Next page"
        className="flex items-center justify-center w-9 h-9 sm:w-8 sm:h-8 rounded-full text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
      >
        <SoftChevronRightIcon className="h-4 w-4" />
      </button>
    </nav>
  );
}

export default UniversalPagination;
