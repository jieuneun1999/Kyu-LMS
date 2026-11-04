"use client";

import Link from "next/link";
import { SoftArrowRightIcon } from "@/components/atoms";
import { NextUpCard } from "@/components/molecules/next-up-card";
import type { AcademicItem } from "@/features/academic-items/types";

interface NextUpSectionProps {
  items: AcademicItem[];
  className?: string;
}

export function NextUpSection({ items, className }: NextUpSectionProps) {
  // Sort upcoming items
  const upcoming = [...items]
    .filter((i) => i.personalProgress !== "done")
    .slice(0, 3);

  return (
    <section className={className}>
      {/* Section Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink">
            Next Up
          </h2>
          <p className="text-xs text-muted">
            In order of due date. Progress here is personal; official status lives on each item.
          </p>
        </div>

        <Link
          href="/work"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#265dad] hover:underline shrink-0"
        >
          <span>View all work</span>
          <SoftArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* 3-Column Card Grid with Fluid Width Adaptation */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 w-full transition-all duration-300 ease-in-out">
        {upcoming.length > 0 ? (
          upcoming.map((item) => <NextUpCard key={item.id} item={item} />)
        ) : (
          <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-gray-500 shadow-2xs">
            All caught up! No upcoming coursework.
          </div>
        )}
      </div>
    </section>
  );
}
