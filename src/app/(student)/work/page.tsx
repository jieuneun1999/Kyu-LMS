"use client";

import { PageContainer } from "@/components/layouts/page-container";
import { WorkList } from "@/components/organisms/work-list";
import { WorkSidebarSchedule } from "@/components/organisms/work-sidebar-schedule";
import { useUIStore } from "@/stores/ui-store";
import { SoftPlusIcon } from "@/components/atoms";

export default function MyWorkPage() {
  const { setTaskSheetOpen } = useUIStore();

  return (
    <PageContainer className="space-y-6">
      {/* Top Header Row: Title & Action Button */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink md:text-3xl">
            My Work
          </h1>
          <p className="mt-1 text-xs text-muted font-medium">
            Unified academic task dashboard with live daily timeline.
          </p>
        </div>

        {/* Primary Action Button */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTaskSheetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover transition-all cursor-pointer hover:shadow-sm"
          >
            <SoftPlusIcon className="h-3.5 w-3.5 text-primary-text" />
            <span>Personal task</span>
          </button>
        </div>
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
