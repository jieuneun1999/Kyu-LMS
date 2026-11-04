"use client";

import { useState, useEffect } from "react";
import { PageContainer } from "@/components/layouts/page-container";
import { NextUpSection } from "@/components/organisms/next-up-section";
import { ThisWeekSection } from "@/components/organisms/this-week-section";
import { LatestUpdates } from "@/components/organisms/latest-updates";
import { useAcademicStore } from "@/stores/academic-store";
import { DEMO_STUDENT_FIRST_NAME, DEMO_STUDENT_NAME } from "@/lib/constants";

export default function HomePage() {
  const { items, events } = useAcademicStore();

  const [greeting, setGreeting] = useState("Good afternoon");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
      setGreeting("Good morning");
    } else if (hour >= 12 && hour < 18) {
      setGreeting("Good afternoon");
    } else {
      setGreeting("Good evening");
    }
  }, []);

  const firstName = DEMO_STUDENT_FIRST_NAME || DEMO_STUDENT_NAME.split(" ")[0];

  const dueCount = items.filter((i) => i.personalProgress === "todo").length;
  const inProgressCount = items.filter((i) => i.personalProgress === "in_progress").length;
  const doneCount = items.filter((i) => i.personalProgress === "done").length;
  const totalTasks = dueCount + inProgressCount + doneCount || 1;

  const duePercent = Math.max(10, Math.round((dueCount / totalTasks) * 100));
  const inProgressPercent = Math.max(10, Math.round((inProgressCount / totalTasks) * 100));
  const donePercent = doneCount > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;

  return (
    <PageContainer className="space-y-8">
      {/* Top Header Row: Date & Greeting (Left) + "This week" Progress Summary Block (Right) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pt-1">
        {/* Left: Date & Greeting */}
        <div>
          <p className="text-xs font-semibold text-muted tracking-tight">
            Saturday, October 24, 2026
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink md:text-3xl">
            {greeting}, {firstName}.
          </h1>
        </div>

        {/* Right: "This week" Summary Block with Segmented Progress Bar */}
        <div className="flex flex-col justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs sm:w-80">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-gray-900 tracking-tight">This week</span>
            <span className="text-[11px] font-medium text-gray-500">
              {dueCount} due · {inProgressCount} in progress · {doneCount} done
            </span>
          </div>

          {/* Segmented Horizontal Progress Bar with Distinct Colors matching PDF Baseline */}
          <div className="flex h-2 w-full items-center gap-1 rounded-full bg-gray-100 overflow-hidden">
            {/* Due Segment (Campus Blue #265dad) */}
            <div
              className="h-full rounded-l-full bg-[#265dad] transition-all"
              style={{ width: `${duePercent}%` }}
              title={`${dueCount} due`}
            />
            {/* In Progress Segment (Sky Blue) */}
            <div
              className="h-full bg-[#38BDF8] transition-all"
              style={{ width: `${inProgressPercent}%` }}
              title={`${inProgressCount} in progress`}
            />
            {/* Done Segment (Emerald) */}
            {donePercent > 0 && (
              <div
                className="h-full rounded-r-full bg-[#10B981] transition-all"
                style={{ width: `${donePercent}%` }}
                title={`${doneCount} done`}
              />
            )}
          </div>
        </div>
      </div>

      {/* 1. Next Up (Task-First Focal Zone with Physical Folder-Type Cards) */}
      <NextUpSection items={items} />

      {/* 2. This Week (Horizontal 7-Day Calendar Row with Today Card & Pastel Task Blocks) */}
      <ThisWeekSection items={items} />

      {/* 3. Latest Updates (Physical Folder-Type Cards with Stylized Overlapping Paper Sheets) */}
      <LatestUpdates events={events} />
    </PageContainer>
  );
}
