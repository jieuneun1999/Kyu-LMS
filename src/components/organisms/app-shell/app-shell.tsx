"use client";

import { TaskStatusBanner } from "@/components/auth/academic-data-boundary";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileNavBar } from "./mobile-nav-bar";
import { SearchDialog } from "@/components/organisms/search-dialog";
import { AIDrawer } from "@/components/organisms/ai-drawer";
import { PersonalTaskSheet } from "@/components/organisms/personal-task-sheet";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { MotionConfig } from "framer-motion";

interface AppShellProps {
  children: React.ReactNode;
  canTeach: boolean;
}

export function AppShell({ children, canTeach }: AppShellProps) {
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-ground text-textPrimary antialiased transition-colors duration-300">
      {/* Desktop Sidebar Rail */}
      <Sidebar canTeach={canTeach} />

      {/* Master Content Card: Floating rounded container wrapping Header and main */}
      <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "flex-1 flex flex-col h-full min-w-0 transition-[margin-left,background-color,border-color] duration-300 ease-in-out will-change-[margin-left]",
          "md:h-[calc(100vh-24px)] md:my-3 md:mr-3",
          "bg-canvas text-textPrimary rounded-none md:rounded-2xl shadow-none md:shadow-sm border-0 md:border md:border-border",
          sidebarOpen ? "md:ml-[302px]" : "md:ml-[68px]",
          "overflow-y-auto custom-scrollbar",
          "[&::-webkit-scrollbar]:w-2",
          "[&::-webkit-scrollbar-track]:bg-transparent",
          "[&::-webkit-scrollbar-thumb]:bg-slate-300/50",
          "dark:[&::-webkit-scrollbar-thumb]:bg-slate-600/50",
          "[&::-webkit-scrollbar-thumb]:rounded-full",
          "hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/80",
          "dark:hover:[&::-webkit-scrollbar-thumb]:bg-slate-500/80"
        )}
      >
        {/* Top Header inside Master Card */}
        <Header />

        {/* Scrollable Content Region inside Master Card */}
        <main className="flex-1 bg-canvas text-textPrimary pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:pb-8">
          <TaskStatusBanner />
          {children}
        </main>
      </div>

      {/* Mobile Navigation */}
      <MobileNavBar canTeach={canTeach} />
      </MotionConfig>

      {/* Global Contextual Modals & Overlays */}
      <SearchDialog />
      <AIDrawer />
      <PersonalTaskSheet />
    </div>
  );
}
