"use client";

import Link from "next/link";
import { useState } from "react";
import {
  SoftCheckCircleIcon,
  SoftCircleIcon,
  SoftSpinnerIcon,
  SoftAlertCircleIcon,
  SoftPlusIcon,
  CourseCode,
  SourceBrandBadge,
} from "@/components/atoms";
import { SoftDropdown, DropdownOption } from "@/components/molecules/soft-dropdown";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { useUIStore } from "@/stores/ui-store";
import type { ItemSource, PersonalProgress } from "@/features/academic-items/types";
import { format, formatDistanceToNow } from "date-fns";
import { getPastelScheme } from "@/lib/course-pastels";

export function WorkList() {
  const { items, courses, filters, setFilter, updatePersonalProgress } = useAcademicStore();
  const { setTaskSheetOpen } = useUIStore();
  const courseColors = useThemeStore((s) => s.courseColors);

  const [activeFilterPill, setActiveFilterPill] = useState<string>("all");

  const totalCount = items.length;
  const todoCount = items.filter((i) => i.personalProgress === "todo").length;
  const inProgressCount = items.filter((i) => i.personalProgress === "in_progress").length;
  const doneCount = items.filter((i) => i.personalProgress === "done").length;

  const filteredItems = items.filter((item) => {
    // Top filter pills
    if (activeFilterPill === "todo" && item.personalProgress !== "todo") return false;
    if (activeFilterPill === "in_progress" && item.personalProgress !== "in_progress") return false;
    if (activeFilterPill === "done" && item.personalProgress !== "done") return false;

    // Dropdown filters
    if (filters.source !== "all" && item.source !== filters.source) return false;
    if (filters.courseId !== "all" && item.courseId !== filters.courseId) return false;

    return true;
  });

  const getCourseDotColor = (courseId: string) => {
    const color = courseColors[courseId] || "campus-blue";
    return getPastelScheme(color).dotClass;
  };

  const handleCycleStatus = (e: React.MouseEvent, itemId: string, current: PersonalProgress) => {
    e.preventDefault();
    e.stopPropagation();
    const next: Record<PersonalProgress, PersonalProgress> = {
      todo: "in_progress",
      in_progress: "done",
      done: "todo",
    };
    updatePersonalProgress(itemId, next[current]);
  };

  const sourceOptions: DropdownOption[] = [
    { value: "all", label: "Any" },
    {
      value: "google_classroom",
      label: "Google Classroom",
      badge: <SourceBrandBadge source="google_classroom" size="xs" className="w-4 h-4 p-0.5 rounded-sm" />,
    },
    {
      value: "microsoft_teams",
      label: "Microsoft Teams",
      badge: <SourceBrandBadge source="microsoft_teams" size="xs" className="w-4 h-4 p-0.5 rounded-sm" />,
    },
    {
      value: "personal",
      label: "Personal tasks",
      badge: <SourceBrandBadge source="personal" size="xs" className="w-4 h-4 p-0.5 rounded-sm" />,
    },
  ];

  const courseOptions: DropdownOption[] = [
    { value: "all", label: "Any" },
    ...courses.map((c) => {
      const colorKey = courseColors[c.id] || "campus-blue";
      const pastel = getPastelScheme(colorKey);
      return {
        value: c.id,
        label: c.code,
        badge: (
          <span
            style={{
              backgroundColor: pastel.cardBgHex,
              borderColor: pastel.borderHex,
            }}
            className="h-2 w-2 rounded-full border shrink-0"
          />
        ),
      };
    }),
  ];

  return (
    <div className="space-y-6">
      {/* Filter Row: Soft Pill Controls + Standardized Dropdowns */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="inline-flex items-center rounded-full bg-[#F3F4F6] p-1 border border-slate-200/60 gap-0.5">
          <button
            type="button"
            onClick={() => setActiveFilterPill("all")}
            className={cn(
              "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
              activeFilterPill === "all"
                ? "bg-white text-gray-900 shadow-sm font-bold"
                : "text-gray-500 hover:text-gray-900"
            )}
          >
            All {totalCount}
          </button>

          <button
            type="button"
            onClick={() => setActiveFilterPill("todo")}
            className={cn(
              "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
              activeFilterPill === "todo"
                ? "bg-white text-gray-900 shadow-sm font-bold"
                : "text-gray-500 hover:text-gray-900"
            )}
          >
            To do {todoCount}
          </button>

          <button
            type="button"
            onClick={() => setActiveFilterPill("in_progress")}
            className={cn(
              "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
              activeFilterPill === "in_progress"
                ? "bg-white text-gray-900 shadow-sm font-bold"
                : "text-gray-500 hover:text-gray-900"
            )}
          >
            In progress {inProgressCount}
          </button>

          <button
            type="button"
            onClick={() => setActiveFilterPill("done")}
            className={cn(
              "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
              activeFilterPill === "done"
                ? "bg-white text-gray-900 shadow-sm font-bold"
                : "text-gray-500 hover:text-gray-900"
            )}
          >
            Done {doneCount}
          </button>
        </div>

        {/* Standardized Drop-Down Triggers with Smooth Micro-interactions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <SoftDropdown
            label="Filter by source"
            prefix="Source:"
            value={filters.source}
            options={sourceOptions}
            onChange={(val) => setFilter("source", val as ItemSource | "all")}
          />

          <SoftDropdown
            label="Filter by course"
            prefix="Course:"
            value={filters.courseId}
            options={courseOptions}
            onChange={(val) => setFilter("courseId", val)}
          />
        </div>
      </div>

      {/* Main Table Container */}
      <div className="rounded-2xl border border-slate-200/70 bg-white overflow-hidden shadow-2xs">
        {/* Table Header */}
        <div className="grid grid-cols-12 gap-3 border-b border-slate-200/70 bg-[#F9FAFB] px-4 py-2.5 text-[11px] font-bold text-slate-500 tracking-wider">
          <div className="col-span-5 md:col-span-4 2xl:col-span-4">Item · Due this week</div>
          <div className="hidden sm:block col-span-3 2xl:col-span-2">Source</div>
          <div className="col-span-4 sm:col-span-2 2xl:col-span-2">Due</div>
          <div className="col-span-3 sm:col-span-3 2xl:col-span-2 min-w-[100px]">Personal</div>
          <div className="col-span-2 hidden 2xl:block text-right">Official</div>
        </div>

        {/* Table Rows Container Constrained to 6 rows with seamless custom scrollbar */}
        <div className="divide-y divide-slate-100 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 hover:[&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full">
          {filteredItems.map((item) => {
            const isIM = item.courseCode === "IM201";

            return (
              <Link
                key={item.id}
                href={`/work/${item.id}`}
                className="grid grid-cols-12 items-center gap-3 px-4 py-3 text-xs transition-colors hover:bg-slate-50/70 group"
              >
                {/* Column 1: Checkbox + Title + Course dot/name */}
                <div className="col-span-5 md:col-span-4 2xl:col-span-4 flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => handleCycleStatus(e, item.id, item.personalProgress)}
                    className="shrink-0 p-1 text-slate-400 hover:text-slate-700 focus:outline-hidden cursor-pointer"
                    title="Toggle Personal Status"
                  >
                    {item.personalProgress === "done" && (
                      <SoftCheckCircleIcon className="h-4 w-4 text-emerald-600" />
                    )}
                    {item.personalProgress === "in_progress" && (
                      <SoftSpinnerIcon className="h-4 w-4 text-[#265dad]" />
                    )}
                    {item.personalProgress === "todo" && (
                      <SoftCircleIcon className="h-4 w-4 text-slate-300" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-bold text-gray-900 group-hover:text-[#265dad] transition-colors text-xs leading-snug">
                      {item.title}
                    </h3>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted min-w-0">
                      <CourseCode code={item.courseCode} courseId={item.courseId} />
                      <span className="truncate font-medium">{item.courseName}</span>
                    </div>
                  </div>
                </div>

                {/* Column 2: Source (Official Brand Logo in Unified Micro-Container + Stacked Text) */}
                <div className="hidden sm:flex items-center gap-2.5 col-span-3 2xl:col-span-2 min-w-0">
                  <SourceBrandBadge
                    source={item.source}
                    size="sm"
                    className="w-7 h-7 p-1 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-gray-900 text-xs">
                      {item.source === "google_classroom"
                        ? "Google Classroom"
                        : item.source === "personal"
                        ? "Personal Task"
                        : "Microsoft Teams"}
                    </p>
                    <p className="text-[10px] text-faint truncate">
                      {item.source === "personal" ? "Local only" : "Demo source"}
                    </p>
                  </div>
                </div>

                {/* Column 3: Due Date */}
                <div className="col-span-4 sm:col-span-2 2xl:col-span-2 min-w-0">
                  <p className="font-semibold text-gray-900 truncate text-xs">
                    {item.dueAt ? format(item.dueAt, "EEE, MMM d") : "No date"}
                  </p>
                  <p className="text-[10px] text-faint truncate">
                    {item.dueAt ? formatDistanceToNow(item.dueAt, { addSuffix: true }).replace("about ", "") : ""}
                  </p>
                </div>

                {/* Column 4: Personal Status (Protected with whitespace-nowrap and generous min-width) */}
                <div className="col-span-3 sm:col-span-3 2xl:col-span-2 min-w-[100px] flex items-center">
                  {item.personalProgress === "done" && (
                    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-emerald-50 border border-emerald-200/60 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
                      Done
                    </span>
                  )}
                  {item.personalProgress === "in_progress" && (
                    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-blue-50 border border-blue-200/60 px-2.5 py-0.5 text-[10px] font-bold text-[#1E3A8A] shrink-0">
                      In progress
                    </span>
                  )}
                  {item.personalProgress === "todo" && (
                    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-slate-100 border border-slate-200/60 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">
                      To do
                    </span>
                  )}
                </div>

                {/* Column 5: Official Status (Separated clearly) */}
                <div className="col-span-2 hidden 2xl:block text-right min-w-0">
                  {item.source === "personal" ? (
                    <>
                      <p className="font-semibold text-muted text-[11px]">Personal</p>
                      <p className="text-[10px] text-faint font-medium">Local only</p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-slate-600 text-xs">Unknown</p>
                      <p className="text-[10px] text-faint font-medium">
                        {isIM ? "Add-on test" : "In Teams"}
                      </p>
                    </>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Bottom Info Cards with Enhanced Typographic Hierarchy & Spacing */}
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2 pt-2">
        {/* Card 1: Add personal task helper */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 text-xs shadow-2xs">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="mt-0.5 rounded-xl bg-slate-100 p-2.5 text-slate-600 shrink-0">
              <SoftPlusIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h4 className="font-bold text-gray-900 text-sm tracking-tight">
                {items.some((i) => i.source === "personal")
                  ? `Personal tasks (${items.filter((i) => i.source === "personal").length})`
                  : "No personal tasks yet"}
              </h4>
              <p className="text-xs text-muted leading-relaxed mt-1 max-w-sm">
                Add reminders that don&apos;t come from an LMS. They stay in QCU Hub.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTaskSheetOpen(true)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-bold text-gray-900 hover:bg-slate-50 shrink-0 cursor-pointer text-xs shadow-2xs transition-colors self-start sm:self-center"
          >
            {items.some((i) => i.source === "personal") ? "+ Add another" : "Add task"}
          </button>
        </div>

        {/* Card 2: Personal ≠ Official Notice */}
        <div className="flex items-start gap-3.5 rounded-2xl border border-amber-200/80 bg-[#FFFBEB] p-5 text-xs shadow-2xs">
          <SoftAlertCircleIcon className="mt-0.5 h-4.5 w-4.5 text-amber-700 shrink-0" />
          <div className="space-y-1 min-w-0">
            <h4 className="font-bold text-amber-900 text-sm tracking-tight">
              Personal ≠ Official
            </h4>
            <p className="text-xs text-amber-800 leading-relaxed">
              Marking Done here never submits. Official status comes only from Google Classroom or Microsoft Teams.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
