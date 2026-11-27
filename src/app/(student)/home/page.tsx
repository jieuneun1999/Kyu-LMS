"use client";

import { PageContainer } from "@/components/layouts/page-container";
import { KyuMascot } from "@/components/mascot/kyu-mascot";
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
  const heroPose=dueToday===0 && !next ? "cheer" : hour<12 ? "coffee" : hour<18 ? "laptop" : hour<22 ? "reading" : "sleep";


  return (
    <PageContainer className="space-y-6 sm:space-y-8 pb-12">
      {/* ============================================================== */}
      {/* SECTION 1: HERO & STATS (2 COLUMNS)                            */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        {/* Left Container: Hero Banner ("Good evening, Alex") on the theme Today hero */}
        <div className="lg:col-span-8 relative overflow-hidden rounded-3xl bg-hero text-hero-text p-5 sm:p-8 shadow-2xl shadow-hero/30 dark:shadow-black/60 border-[6px] border-surface ring-1 ring-border flex flex-col justify-between min-h-[220px] transition-colors duration-300">
          {/* Subtle Dotted Background Pattern */}
          <div
            className="absolute inset-0 pointer-events-none bg-hero-dot transition-colors duration-300"
            style={{
              maskImage: "radial-gradient(#000 1.5px, transparent 1.5px)",
              maskSize: "16px 16px",
            }}
            aria-hidden="true"
          />

          {/* Header Meta Badges: unified upper-left row on mobile; split with sync chip on md+ */}
          <div className="relative z-10 flex items-center flex-nowrap gap-2 md:flex-wrap md:justify-between">
            <span className="inline-flex items-center rounded-md bg-hero-chip px-2.5 py-1 font-mono text-[11px] sm:text-xs font-semibold tracking-wide whitespace-nowrap text-hero-text md:text-[11px] md:font-bold md:tracking-wider">
              {academicDate(now,{weekday:"short",month:"short",day:"numeric"}).toUpperCase()}
            </span>
            <div className="flex min-w-0 flex-nowrap items-center gap-2 md:flex-wrap md:justify-end md:rounded-full md:bg-hero">
              <div className="hidden md:inline-flex items-center">
                <WorkspaceSyncChip variant="hero" />
              </div>
              <span className="inline-flex items-center rounded-md bg-hero-chip px-2.5 py-1 text-[11px] sm:text-xs font-semibold tracking-wide whitespace-nowrap text-hero-text md:min-h-[32px] md:rounded-full md:px-3.5 md:text-xs md:tracking-normal">
                {dueToday} due today
              </span>
            </div>
          </div>

          {/* Prominent Greeting & Context Copy */}
          <div className="relative z-10 mt-6 md:pr-52 lg:pr-60 xl:pr-72">
            <h1 className="text-2xl sm:text-3xl font-black leading-[1.15] tracking-tight text-hero-text text-balance break-words">
              {greeting}, {student.firstName}.
            </h1>
            <p className="mt-2 pr-24 sm:pr-32 md:pr-0 text-sm sm:text-base font-normal text-hero-text-soft leading-relaxed">
              {dueToday === 0 ? "Nothing due today." : `${dueToday} outstanding deadline${dueToday===1 ? "" : "s"} today.`}{" "}
              {next ? <>Next: <span className="font-semibold text-hero-text break-words">{next.title}</span></> : "No upcoming deadlines."}
            </p>
          </div>

          {/* Kyu leans on the date, in the space the greeting already keeps clear on the right. */}
          <KyuMascot pose={heroPose} size={150} priority className="kyu-peek absolute bottom-0 right-3 z-[5] hidden drop-shadow-[0_10px_16px_rgba(0,0,0,0.18)] md:block lg:right-10" />
          <KyuMascot pose={heroPose} size={88} priority className="kyu-peek absolute bottom-0 right-1 z-[5] drop-shadow-[0_8px_12px_rgba(0,0,0,0.18)] md:hidden" />

          {/* Giant Cropped "24" Watermark on the Right Edge */}
          <div
            aria-hidden="true"
            className="absolute -bottom-2 right-2 select-none pointer-events-none text-[92px] sm:text-[124px] font-black text-hero-numeral leading-[0.78] tracking-tighter z-0 overflow-hidden md:-right-3 md:-bottom-10 md:text-[13.5rem] lg:-right-4 lg:-bottom-12 lg:text-[15.5rem] xl:-right-4 xl:-bottom-14 xl:text-[16.5rem] md:leading-[0.82] md:tracking-tight"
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
