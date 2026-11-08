"use client";

import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { BottomNav } from "./bottom-nav";
import { SearchDialog } from "@/components/organisms/search-dialog";
import { AIDrawer } from "@/components/organisms/ai-drawer";
import { PersonalTaskSheet } from "@/components/organisms/personal-task-sheet";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);

  return (
    <div className="min-h-screen bg-canvas text-textPrimary antialiased transition-colors duration-300">
      {/* Desktop Sidebar Rail */}
      <Sidebar />

      {/* Master Content Card: Floating rounded container wrapping Header and main */}
      <div
        className={cn(
          "flex flex-col transition-[margin-left,background-color,border-color] duration-300 ease-in-out will-change-[margin-left]",
          "min-h-screen md:min-h-0 md:h-[calc(100vh-24px)] md:my-3 md:mr-3",
          "bg-canvas text-textPrimary rounded-none md:rounded-2xl shadow-none md:shadow-sm border-0 md:border md:border-border overflow-hidden",
          sidebarOpen ? "md:ml-[302px]" : "md:ml-[68px]"
        )}
      >
        {/* Top Header inside Master Card */}
        <Header />

        {/* Scrollable Content Region inside Master Card */}
        <main className="flex-1 overflow-y-auto bg-canvas text-textPrimary pb-[var(--bottom-nav-height)] md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Navigation */}
      <BottomNav />

      {/* Global Contextual Modals & Overlays */}
      <SearchDialog />
      <AIDrawer />
      <PersonalTaskSheet />
    </div>
  );
}
