"use client";

import { useEffect, useState } from "react";
import { PageContainer } from "@/components/layouts/page-container";
import { KyuMascot } from "@/components/mascot/kyu-mascot";
import { useAcademicStore } from "@/stores/academic-store";
import { CourseCard } from "@/components/molecules/course-card";
import { PENDING_JOIN_KEY, SimulatedLmsJoinDialog, type JoinProvider } from "@/components/molecules/simulated-lms-join-dialog";
import { SoftPlusIcon, SoftBookIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";
import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";
import { currentWorkItems } from "@/features/academic-items/current-work";
import { isWorkItemDone } from "@/features/academic-items/work-status";

const JOIN_RETURN_MESSAGES: Record<string, string> = {
  class_joined_syncing: "You’ve joined the class. We’re syncing your coursework.",
  class_join_fallback: "Kyu could not join this class. Open Google Classroom to enter your class code.",
  class_join_unconfirmed: "Classroom did not confirm enrollment. Check your classes in Google Classroom before trying again.",
  reconnect_required: "Connection consent was canceled or expired. Try connecting again.",
  wrong_account: "Use the account already linked in Settings before choosing a different account.",
  invalid_input: "Authorization could not be validated. Try connecting again.",
  unavailable: "Provider connection is temporarily unavailable. Try again.",
  connected: `${SIMULATED_LABEL} connected. Enter your class code to join.`,
  connected_sync_pending: `${SIMULATED_LABEL} connected. Enter your class code to join.`,
  connected_sync_failed: `${SIMULATED_LABEL} connected. Enter your class code to join.`,
  denied: `You cancelled in ${SIMULATED_LABEL}. Nothing was connected.`,
  authorization_expired: `The connection request expired. Try connecting ${SIMULATED_LABEL} again.`,
};

export default function CoursesPage() {
  const { courses, items: savedItems } = useAcademicStore();
  const items = currentWorkItems(savedItems, courses);

  const [selectedFilter, setSelectedFilter] = useState<"all" | "simulated_lms" | "classroom">("all");
  const [joinDialog, setJoinDialog] = useState<{ provider: JoinProvider | null; code: string } | null>(null);
  const [joinNotice, setJoinNotice] = useState<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const googleOutcome = url.searchParams.get("google");
    const simOutcome = url.searchParams.get("simulated");
    const outcome = googleOutcome ?? simOutcome;
    if (!outcome) return;

    url.searchParams.delete("google");
    url.searchParams.delete("simulated");
    window.history.replaceState(null, "", url);

    let active = true;
    void useAcademicStore.getState().loadTasks().then(() => {
      if (!active) return;
      if (JOIN_RETURN_MESSAGES[outcome]) setJoinNotice(JOIN_RETURN_MESSAGES[outcome]);
      if (googleOutcome === "connected") {
        setJoinDialog({ provider: "google", code: "" });
      } else if (simOutcome?.startsWith("connected")) {
        let pendingCode: string | null = null;
        try { pendingCode = sessionStorage.getItem(PENDING_JOIN_KEY); sessionStorage.removeItem(PENDING_JOIN_KEY); } catch {}
        setJoinDialog({ provider: "coursebridge", code: pendingCode && pendingCode !== "__reopen__" ? pendingCode : "" });
      }
    });
    return () => { active = false; };
  }, []);

  // Counts
  const countAll = courses.length;
  const countSimulated = courses.filter((c) => c.provider === "simulated_lms").length;
  const countClassroom = courses.filter((c) => c.provider === "google_classroom").length;

  const filteredCourses = courses.filter((course) => {
    if (selectedFilter === "simulated_lms" && course.provider !== "simulated_lms") return false;
    if (selectedFilter === "classroom" && course.provider !== "google_classroom") return false;
    return true;
  });

  return (
    <PageContainer className="space-y-6">
      {/* 1. Header & Navigation: Balanced Layout (Title on Left, Filter Tabs on Right) */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-hairline pb-4">
        <div className="relative w-fit pr-[68px]">
          <KyuMascot pose="study" size={66} flip className="kyu-peek absolute bottom-0 right-0" />
          <h1 className="text-2xl font-black tracking-tight text-ink md:text-3xl">
            Courses
          </h1>
          <p className="mt-1 text-xs text-muted font-medium">
            {courses.length} saved courses · Live workspace
          </p>
        </div>

        {/* Filter Tabs: Single-line Flex-nowrap Container with Conditional Mobile Text */}
        <div className="flex flex-nowrap items-center justify-between w-full md:w-auto gap-1 md:gap-2 rounded-2xl md:rounded-full bg-segment p-1 border border-border/60 overflow-hidden">
          <button
            type="button"
            onClick={() => setSelectedFilter("all")}
            className={cn(
              "flex-auto md:flex-initial flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 rounded-full px-2 py-1.5 sm:px-2.5 md:px-4 md:py-2 text-[11px] md:text-sm font-medium transition-all cursor-pointer",
              selectedFilter === "all"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span>All</span>
            <span
              className={cn(
                "flex w-4 h-4 md:w-5 md:h-5 items-center justify-center rounded-full text-[10px] md:text-xs font-bold shrink-0",
                selectedFilter === "all"
                  ? "bg-today-band text-link"
                  : "bg-pressed/80 text-textSecondary"
              )}
            >
              {countAll}
            </span>
          </button>

          <button
            type="button"
            aria-label={SIMULATED_LABEL}
            onClick={() => setSelectedFilter("simulated_lms")}
            className={cn(
              "flex-auto md:flex-initial flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 rounded-full px-2 py-1.5 sm:px-2.5 md:px-4 md:py-2 text-[11px] md:text-sm font-medium transition-all cursor-pointer",
              selectedFilter === "simulated_lms"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span className="block sm:hidden truncate">Sim. Teams</span>
            <span className="hidden sm:block">{SIMULATED_LABEL}</span>
            <span
              className={cn(
                "flex w-4 h-4 md:w-5 md:h-5 items-center justify-center rounded-full text-[10px] md:text-xs font-bold shrink-0",
                selectedFilter === "simulated_lms"
                  ? "bg-today-band text-link"
                  : "bg-pressed/80 text-textSecondary"
              )}
            >
              {countSimulated}
            </span>
          </button>

          <button
            type="button"
            aria-label="Google Classroom"
            onClick={() => setSelectedFilter("classroom")}
            className={cn(
              "flex-auto md:flex-initial flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 rounded-full px-2 py-1.5 sm:px-2.5 md:px-4 md:py-2 text-[11px] md:text-sm font-medium transition-all cursor-pointer",
              selectedFilter === "classroom"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span className="block sm:hidden truncate">Classroom</span>
            <span className="hidden sm:block">Google Classroom</span>
            <span
              className={cn(
                "flex w-4 h-4 md:w-5 md:h-5 items-center justify-center rounded-full text-[10px] md:text-xs font-bold shrink-0",
                selectedFilter === "classroom"
                  ? "bg-today-band text-link"
                  : "bg-pressed/80 text-textSecondary"
              )}
            >
              {countClassroom}
            </span>
          </button>
        </div>
      </div>

      {joinNotice && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-2xl border border-info-border/60 bg-info-bg/50 px-4 py-3 text-xs text-textPrimary">
          <p>{joinNotice}</p>
          <button
            type="button"
            onClick={() => setJoinNotice(null)}
            className="shrink-0 font-semibold text-link hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Course Cards (Skeuomorphic layered folder grid: max 2 folders per row on mobile) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4 pt-6">
        {filteredCourses.map((course) => (
          <CourseCard
            key={course.id}
            course={course}
            stats={{dueText: `${items.filter(i=>i.courseId===course.id && !isWorkItemDone(i)).length} to do`,updatesText: `${items.filter(i=>i.courseId===course.id).length} saved`}}
          />
        ))}

        {/* 3. "Join a class" Card */}
        <button
          type="button"
          onClick={() => {
            setJoinNotice(null);
            setJoinDialog({ provider: null, code: "" });
          }}
          className="group relative flex min-h-[200px] sm:min-h-[240px] flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-border bg-surface/70 p-4 sm:p-6 text-center transition-all duration-300 hover:border-primary hover:bg-surface focus-visible:outline-hidden shadow-2xs hover:shadow-md cursor-pointer"
        >
          <div className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-button-secondary text-textSecondary group-hover:bg-primary group-hover:text-primary-text transition-all shadow-2xs">
            <SoftPlusIcon className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <h3 className="mt-2.5 sm:mt-3 text-xs sm:text-sm font-bold text-textPrimary group-hover:text-link transition-colors">
            Join a class
          </h3>
          <p className="mt-1 text-[10px] sm:text-xs text-muted max-w-[210px] leading-relaxed hidden sm:block">
            Join with a class code for Google Classroom or Simulated Microsoft Teams.
          </p>
        </button>
      </div>

      {/* Empty Filter Fallback */}
      {filteredCourses.length === 0 && (
        <div className="py-16 text-center text-xs text-muted border border-dashed border-border rounded-2xl bg-surface p-8 space-y-2">
          <SoftBookIcon className="h-8 w-8 mx-auto text-textTertiary" />
          <p className="font-bold text-textPrimary">{courses.length ? "No matching courses found" : "No saved courses yet"}</p>
          <p className="text-muted">
            {courses.length ? "Try adjusting your provider filter above." : "Use Join a class above with a class code, or manage connections in Settings."}
          </p>
        </div>
      )}

      {/* 4. Footer Descriptive Text (Exact Baseline Match) */}
      <div className="pt-4 border-t border-hairline">
        <p className="text-[11px] text-muted leading-relaxed">
          Open a folder to see its requirements, materials and updates. Folder colors are personal and only change your view.
        </p>
      </div>

      {joinDialog && (
        <SimulatedLmsJoinDialog
          initialProvider={joinDialog.provider}
          initialCode={joinDialog.code}
          returnTo="courses"
          onClose={() => setJoinDialog(null)}
        />
      )}
    </PageContainer>
  );
}
