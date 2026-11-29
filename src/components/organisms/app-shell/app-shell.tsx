"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { TaskStatusBanner } from "@/components/auth/academic-data-boundary";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileNavBar } from "./mobile-nav-bar";
import { SearchDialog } from "@/components/organisms/search-dialog";
import { AIDrawer } from "@/components/organisms/ai-drawer";
import { PersonalTaskSheet } from "@/components/organisms/personal-task-sheet";
import { TeacherAssignmentForm } from "@/components/organisms/teacher-assignment-card";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import { isInTeacherWorkspace } from "@/features/teaching/workspace-data";
import { cn } from "@/lib/utils";
import { MotionConfig } from "framer-motion";

interface AppShellProps {
  children: React.ReactNode;
  canTeach: boolean;
  hasStudentCourses?: boolean;
}

export function AppShell({ children, canTeach, hasStudentCourses = true }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);
  const aiDrawerOpen = useUIStore((s) => s.aiDrawerOpen);
  const setAIDrawerOpen = useUIStore((s) => s.setAIDrawerOpen);
  const teacherAssignmentModalOpen = useUIStore((s) => s.teacherAssignmentModalOpen);
  const setTeacherAssignmentModalOpen = useUIStore((s) => s.setTeacherAssignmentModalOpen);
  const courses = useAcademicStore((s) => s.courses);
  const inTeacherWorkspace = isInTeacherWorkspace(pathname, canTeach, hasStudentCourses);
  const classroomTeacherCourses = courses.filter(
    (c) => c.classroomRole === "teacher" && !c.stale && !c.isDemo
  );

  // Professor-only accounts never get the student study assistant.
  const assistantEnabled = !(canTeach && !hasStudentCourses);
  const setAssistantEnabled = useUIStore((s) => s.setAssistantEnabled);
  useEffect(() => { setAssistantEnabled(assistantEnabled); }, [assistantEnabled, setAssistantEnabled]);

  // Close any open student AI Assistant drawer when entering the Teacher Workspace.
  useEffect(() => {
    if (inTeacherWorkspace && aiDrawerOpen) {
      setAIDrawerOpen(false);
    }
  }, [inTeacherWorkspace, aiDrawerOpen, setAIDrawerOpen]);

  // Pure teacher accounts stay separated inside Teacher Workspace (except Settings & lecture recording routes).
  useEffect(() => {
    if (!canTeach || hasStudentCourses) return;
    const isTeacherOrSharedRoute =
      pathname === "/teacher" ||
      pathname.startsWith("/teacher/") ||
      pathname === "/settings" ||
      /^\/courses\/[^/]+(?:\/lectures\/[^/]+)?$/.test(pathname);
    if (!isTeacherOrSharedRoute) {
      router.replace("/teacher");
    }
  }, [canTeach, hasStudentCourses, pathname, router]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-ground text-textPrimary antialiased transition-colors duration-300">
      {/* Desktop Sidebar Rail */}
      <Sidebar canTeach={canTeach} hasStudentCourses={hasStudentCourses} />

      {/* Master Content Card: Floating rounded container wrapping Header and main */}
      <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "flex-1 flex flex-col h-full min-w-0 transition-[margin-left,background-color,border-color] duration-300 ease-in-out will-change-[margin-left]",
          "md:h-[calc(100vh-24px)] md:my-3 md:mr-3",
          "bg-canvas text-textPrimary rounded-none md:rounded-2xl shadow-none md:shadow-sm border-0 md:border md:border-border overflow-hidden",
          sidebarOpen ? "md:ml-[302px]" : "md:ml-[68px]"
        )}
      >
        {/* Top Header inside Master Card */}
        <Header canTeach={canTeach} hasStudentCourses={hasStudentCourses} />

        {/* Scrollable Content Region inside Master Card */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <main className="relative z-0 isolate min-h-full bg-canvas text-textPrimary pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:pb-8">
            <TaskStatusBanner />
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Navigation */}
      <MobileNavBar canTeach={canTeach} hasStudentCourses={hasStudentCourses} />
      </MotionConfig>

      {/* Global Contextual Modals & Overlays */}
      <SearchDialog />
      {/* Kept mounted (hidden) in Teacher Workspace so the student conversation survives a workspace switch. */}
      {assistantEnabled && <div className={inTeacherWorkspace ? "hidden" : "contents"}><AIDrawer /></div>}
      <PersonalTaskSheet />
      {canTeach && teacherAssignmentModalOpen && classroomTeacherCourses.length > 0 && (
        <TeacherAssignmentForm
          courses={classroomTeacherCourses}
          onClose={() => setTeacherAssignmentModalOpen(false)}
        />
      )}
    </div>
  );
}
