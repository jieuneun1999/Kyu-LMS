"use client";

import { PageContainer } from "@/components/layouts/page-container";
import { KyuMascot } from "@/components/mascot/kyu-mascot";
import { WorkList } from "@/components/organisms/work-list";
import { WorkSidebarSchedule } from "@/components/organisms/work-sidebar-schedule";

export default function MyWorkPage() {
  return (
    <PageContainer className="space-y-6">
      {/* Top Header Row: Title */}
      <div className="relative w-fit pr-[68px]">
        <KyuMascot pose="notes" size={60} flip className="kyu-peek absolute bottom-0 right-0" />
        <h1 className="text-2xl font-black tracking-tight text-ink md:text-3xl">
          My Work
        </h1>
        <p className="mt-1 text-xs text-muted font-medium">
          Unified academic task dashboard with live daily timeline.
        </p>
      </div>

      {/* Main Split-Pane Architecture: Left (Task List ~67%) + Right (Calendar & Timeline ~33%) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left Pane: Task List Optimization (xl:col-span-8) */}
        <div className="xl:col-span-8 min-w-0">
          <WorkList />
        </div>

        {/* Right Pane: Compact Calendar + Daily Timeline (xl:col-span-4) */}
        <div className="xl:col-span-4 min-w-0">
          <WorkSidebarSchedule />
        </div>
      </div>
    </PageContainer>
  );
}
