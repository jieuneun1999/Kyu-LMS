"use client";

import { PageContainer } from "@/components/layouts/page-container";
import { WorkspaceSyncChip } from "@/components/molecules/workspace-sync-chip";
import { ThisWeekSummaryCard } from "@/components/organisms/this-week-summary-card";
import { NextUpSection } from "@/components/organisms/next-up-section";
import { ThisWeekSection } from "@/components/organisms/this-week-section";
import { LatestUpdates } from "@/components/organisms/latest-updates";
import { useStudent, useStudentNow } from "@/components/auth/student-provider";
import { academicDate, manilaDay } from "@/features/academic-items/schedule";
import { currentWorkItems } from "@/features/academic-items/current-work";
import { useAcademicStore } from "@/stores/academic-store";

export default function HomePage() {
  const { items: savedItems, courses, events } = useAcademicStore();
  const items = currentWorkItems(savedItems, courses);
  const student=useStudent();
  const now=useStudentNow();
  const today=manilaDay(now);
  const dueToday=items.filter(item=>item.personalProgress!=="done" && item.dueAt && manilaDay(item.dueAt)===today).length;
  const next=[...items].filter(item=>item.personalProgress!=="done" && item.dueAt && item.dueAt>=now).sort((a,b)=>a.dueAt!.getTime()-b.dueAt!.getTime())[0];
  const hour=Number(academicDate(now,{hour:"numeric",hourCycle:"h23"}));
  const greeting=hour<12 ? "Good morning" : hour<18 ? "Good afternoon" : "Good evening";


  return (
    <PageContainer className="space-y-8 pb-12">
      {/* ============================================================== */}
      {/* SECTION 1: HERO & STATS (2 COLUMNS)                            */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Container: Hero Banner ("Good evening, Alex") on the theme Today hero */}
        <div className="@container lg:col-span-8 relative overflow-hidden rounded-3xl bg-hero text-hero-text p-6 sm:p-8 shadow-2xl shadow-hero/30 dark:shadow-black/60 border-[6px] border-surface ring-1 ring-border flex flex-col justify-between min-h-[220px] transition-colors duration-300">
          {/* Subtle Dotted Background Pattern */}
          <div
            className="absolute inset-0 pointer-events-none bg-hero-dot transition-colors duration-300"
            style={{
              maskImage: "radial-gradient(#000 1.5px, transparent 1.5px)",
              maskSize: "16px 16px",
            }}
            aria-hidden="true"
          />

          {/* Header Meta Badges: SAT OCT on left, 0 due today on right */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md bg-hero-chip px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-hero-text">
              {academicDate(now,{weekday:"short",month:"short",day:"numeric"}).toUpperCase()}
            </span>
            <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 rounded-full bg-hero">
              <WorkspaceSyncChip variant="hero" />
              <span className="inline-flex min-h-[32px] items-center rounded-full bg-hero-chip px-3.5 text-xs font-semibold text-hero-text">
                {dueToday} due today
              </span>
            </div>
          </div>

          {/* Prominent Greeting & Context Copy */}
          <div className="relative z-10 mt-6 max-w-xl @max-[32rem]:pr-[clamp(5.5rem,27cqw,10rem)]">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-hero-text">
              {greeting}, {student.firstName}.
            </h1>
            <p className="mt-2 text-sm sm:text-base font-normal text-hero-text-soft leading-relaxed">
              {dueToday === 0 ? "Nothing due today." : `${dueToday} outstanding deadline${dueToday===1 ? "" : "s"} today.`}{" "}
              {next ? <>Next: <span className="font-semibold text-hero-text break-words">{next.title}</span></> : "No upcoming deadlines."}
            </p>
          </div>

          {/* Giant Cropped "24" Watermark on the Right Edge */}
          <div
            aria-hidden="true"
            className="absolute -right-6 -bottom-18 select-none pointer-events-none text-[18rem] font-black text-hero-numeral leading-none z-0 overflow-hidden @max-[32rem]:-right-1 @max-[32rem]:-bottom-3 @max-[32rem]:text-[clamp(4.5rem,25cqw,8rem)]"
          >
            {academicDate(now,{day:"numeric"})}
          </div>
        </div>

        {/* Right Container: Clean White Stats Card */}
        <div className="lg:col-span-4">
          <ThisWeekSummaryCard items={items} />
        </div>
      </div>

      {/* ============================================================== */}
      {/* SECTION 2: NEXT UP (FULL WIDTH, 3-CARD HORIZONTAL GRID)        */}
      {/* ============================================================== */}
      <NextUpSection items={items} />

      {/* ============================================================== */}
      {/* SECTION 3: CALENDAR & MOMENTUM (LEFT CALENDAR + RIGHT MOMENTUM) */}
      {/* ============================================================== */}
      <ThisWeekSection items={items} />

      {/* ============================================================== */}
      {/* SECTION 4: LATEST UPDATES (FULL WIDTH FOLDERS GRID)            */}
      {/* ============================================================== */}
      <LatestUpdates events={events} />
    </PageContainer>
  );
}
