"use client";

import { useState } from "react";
import Link from "next/link";
import { format, isSameDay } from "date-fns";
import {
  SoftCalendarIcon,
  SoftPlusIcon,
  SoftArrowRightIcon,
  SoftFolderIcon,
  SourceBrandBadge,
} from "@/components/atoms";
import { CompactCalendar } from "@/components/molecules";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useUIStore } from "@/stores/ui-store";

interface WorkSidebarScheduleProps {
  className?: string;
}

export function WorkSidebarSchedule({ className }: WorkSidebarScheduleProps) {
  const { items } = useAcademicStore();
  const { setTaskSheetOpen } = useUIStore();

  // Reference date: Saturday, October 24, 2026
  const referenceToday = new Date(2026, 9, 24);

  // Calendar state: Selected date & active displayed month
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date(2026, 9, 1));
  const [selectedDate, setSelectedDate] = useState<Date>(referenceToday);

  // Items due on the selected date
  const selectedDayItems = items
    .filter((item) => item.dueAt && isSameDay(item.dueAt, selectedDate))
    .sort((a, b) => (a.dueAt?.getTime() || 0) - (b.dueAt?.getTime() || 0));

  const isSelectedToday = isSameDay(selectedDate, referenceToday);

  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs space-y-6 sticky top-6",
        className
      )}
    >
      {/* =========================================================
          TOP RIGHT: COMPACT CALENDAR (Month View)
      ========================================================= */}
      <CompactCalendar
        currentMonth={currentMonth}
        onMonthChange={setCurrentMonth}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        todayDate={referenceToday}
        items={items}
      />

      {/* =========================================================
          BOTTOM RIGHT: DAILY TIMELINE (Selected Day Tasks)
      ========================================================= */}
      <div className="space-y-3.5">
        {/* Timeline Header */}
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isSelectedToday ? "Today's Schedule" : "Daily Timeline"}
            </h4>
            <p className="text-sm font-bold text-gray-900 mt-0.5">
              {format(selectedDate, "EEE, MMM d")}
            </p>
          </div>

          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-tight",
              selectedDayItems.length > 0
                ? "bg-blue-100 text-[#1E3A8A]"
                : "bg-slate-100 text-slate-500"
            )}
          >
            {selectedDayItems.length}{" "}
            {selectedDayItems.length === 1 ? "deadline" : "deadlines"}
          </span>
        </div>

        {/* Dynamic Timeline Content with Smooth Fade-and-Slide SVG Micro-Interaction */}
        <div key={selectedDate.toISOString()} className="animate-timeline-enter">
          {selectedDayItems.length > 0 ? (
            <div className="space-y-3">
              {selectedDayItems.map((item) => {
                const isIM =
                  item.courseCode === "IM201" ||
                  item.courseName.toLowerCase().includes("information") ||
                  item.courseName.toLowerCase().includes("info");
                const isDSA =
                  item.courseCode === "DSA301" ||
                  item.courseName.toLowerCase().includes("data structure") ||
                  item.courseName.toLowerCase().includes("dsa");
                const isPM =
                  item.courseCode === "PM101" ||
                  item.courseName.toLowerCase().includes("project management") ||
                  item.courseName.toLowerCase().includes("project");
                const isOOP =
                  item.courseCode === "OOP201" ||
                  item.courseName.toLowerCase().includes("object oriented") ||
                  item.courseName.toLowerCase().includes("oop");

                const code = isIM
                  ? "Info Mgmt"
                  : isDSA
                  ? "DSA"
                  : isPM
                  ? "Proj Mgmt"
                  : isOOP
                  ? "OOP"
                  : item.courseCode;

                // Dynamic solid pastel theme:
                // bg-green-50 for Info Mgmt, bg-blue-50 for NET101, bg-purple-50 for DSA,
                // bg-orange-50 for Clay (Project Management), bg-slate-100/80 for Graphite (OOP)
                const theme = isIM
                  ? {
                      cardBg: "bg-green-50 hover:bg-green-100/70",
                      tagBg: "bg-green-100",
                      tagText: "text-green-800",
                      iconText: "text-green-600",
                      nodeHex: "#22c55e",
                    }
                  : isDSA
                  ? {
                      cardBg: "bg-purple-50 hover:bg-purple-100/70",
                      tagBg: "bg-purple-100",
                      tagText: "text-purple-800",
                      iconText: "text-purple-600",
                      nodeHex: "#a855f7",
                    }
                  : isPM
                  ? {
                      cardBg: "bg-orange-50 hover:bg-orange-100/70",
                      tagBg: "bg-orange-100",
                      tagText: "text-orange-800",
                      iconText: "text-orange-600",
                      nodeHex: "#ea580c",
                    }
                  : isOOP
                  ? {
                      cardBg: "bg-slate-100/80 hover:bg-slate-200/70",
                      tagBg: "bg-slate-200",
                      tagText: "text-slate-800",
                      iconText: "text-slate-600",
                      nodeHex: "#64748b",
                    }
                  : {
                      cardBg: "bg-blue-50 hover:bg-blue-100/70",
                      tagBg: "bg-blue-100",
                      tagText: "text-blue-800",
                      iconText: "text-blue-600",
                      nodeHex: "#3b82f6",
                    };

                const dueTimeStr = item.dueAt ? format(item.dueAt, "h:mm a") : "End of day";

                return (
                  <div key={item.id} className="relative flex items-start gap-2.5 group">
                    {/* Left: Time Stamp */}
                    <div className="flex flex-col items-end pt-1 shrink-0 w-13 text-right">
                      <span className="text-[11px] font-bold text-slate-700 tabular-nums leading-none">
                        {dueTimeStr}
                      </span>
                      <span className="text-[9px] font-semibold text-faint uppercase mt-0.5">
                        Due
                      </span>
                    </div>

                    {/* Timeline Vertical Track & Node */}
                    <div className="flex flex-col items-center self-stretch shrink-0 pt-1.5">
                      <div
                        style={{ backgroundColor: theme.nodeHex }}
                        className="h-2 w-2 rounded-full border border-white ring-1.5 ring-slate-300/80 shrink-0"
                      />
                      <div className="w-px grow bg-slate-200/70 mt-1" />
                    </div>

                    {/* Right: Solid Pastel Task Card with Diffused Drop Shadow (No Outlines) */}
                    <Link
                      href={`/work/${item.id}`}
                      className={cn(
                        "flex-1 rounded-xl p-3 shadow-md shadow-slate-200/60 hover:shadow-lg transition-all hover:scale-[1.01] block group/card min-w-0 border-none",
                        theme.cardBg
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        {/* Course Pill with Custom Solid Pastel SVG Folder Icon */}
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[10px] font-black uppercase tracking-wider border-none",
                            theme.tagBg,
                            theme.tagText
                          )}
                        >
                          <SoftFolderIcon
                            className={cn("h-3 w-3 shrink-0", theme.iconText)}
                          />
                          <span>{code}</span>
                        </span>

                        {/* Solid White Micro-Container Logo (No Gray Outline) */}
                        <SourceBrandBadge
                          source={item.source}
                          size="sm"
                          className="w-7 h-7 rounded-md bg-white shadow-2xs p-1 shrink-0 border-none"
                        />
                      </div>

                      <h5 className="font-bold text-xs text-gray-900 group-hover/card:text-[#265dad] transition-colors line-clamp-2 leading-snug">
                        {item.title}
                      </h5>

                      <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
                        <span className="truncate">
                          {item.source === "google_classroom"
                            ? "Google Classroom"
                            : item.source === "personal"
                            ? "Personal Task"
                            : "Microsoft Teams"}
                        </span>
                        <span className="inline-flex items-center gap-0.5 font-bold text-[#265dad] group-hover/card:translate-x-0.5 transition-transform shrink-0">
                          <span>View</span>
                          <SoftArrowRightIcon className="h-2.5 w-2.5" />
                        </span>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Empty State for Selected Date */
            <div className="flex flex-col items-center justify-center text-center p-5 rounded-xl border border-dashed border-slate-200/90 bg-slate-50/50 space-y-2.5">
              <div className="rounded-full bg-slate-100 p-2 text-slate-400">
                <SoftCalendarIcon className="h-4 w-4" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-gray-900">
                  No deadlines for this day
                </p>
                <p className="text-[11px] text-muted max-w-[200px] leading-relaxed">
                  Nothing scheduled for {format(selectedDate, "MMMM d, yyyy")}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTaskSheetOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-gray-900 shadow-2xs transition-colors cursor-pointer"
              >
                <SoftPlusIcon className="h-3 w-3 text-slate-500" />
                <span>Add personal task</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
