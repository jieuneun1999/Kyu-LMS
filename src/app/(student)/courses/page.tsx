"use client";

import { useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layouts/page-container";
import { useAcademicStore } from "@/stores/academic-store";
import { CourseCard } from "@/components/molecules/course-card";
import { SoftPlusIcon, SoftBookIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";

export default function CoursesPage() {
  const { courses, items, sampleMode } = useAcademicStore();

  const [selectedFilter, setSelectedFilter] = useState<"all" | "teams" | "classroom">("all");

  // Counts
  const countAll = courses.length;
  const countTeams = courses.filter((c) => c.provider === "microsoft_teams").length;
  const countClassroom = courses.filter((c) => c.provider === "google_classroom").length;

  const filteredCourses = courses.filter((course) => {
    if (selectedFilter === "teams" && course.provider !== "microsoft_teams") return false;
    if (selectedFilter === "classroom" && course.provider !== "google_classroom") return false;
    return true;
  });

  const getCourseStats = (code: string) => {
    switch (code) {
      case "NET101":
        return {
          dueText: "1 open · Due Mon, Oct 26",
          updatesText: "1 new",
        };
      case "IM201":
        return {
          dueText: "1 open · Due Wed, Oct 28",
          updatesText: "1 new",
        };
      case "DSA301":
        return {
          dueText: "1 open · Due Fri, Oct 30",
          updatesText: "1 new",
        };
      default:
        return {
          dueText: "1 open requirement",
          updatesText: "1 new",
        };
    }
  };

  return (
    <PageContainer className="space-y-6">
      {/* 1. Header & Navigation: Balanced Layout (Title on Left, Filter Tabs on Right) */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-hairline pb-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink md:text-3xl">
            Courses
          </h1>
          <p className="mt-1 text-xs text-muted font-medium">
            {courses.length} saved courses{sampleMode ? " · Includes labeled samples" : " · Live workspace"}
          </p>
        </div>

        {/* Filter Tabs: Single-line Flex-nowrap Container with Conditional Mobile Text */}
        <div className="flex flex-nowrap items-center justify-between w-full md:w-auto gap-1 md:gap-2 rounded-2xl md:rounded-full bg-segment p-1 border border-border/60 overflow-hidden">
          <button
            type="button"
            onClick={() => setSelectedFilter("all")}
            className={cn(
              "flex-1 md:flex-initial flex items-center justify-center gap-1.5 min-w-0 rounded-full px-1.5 py-1.5 md:px-4 md:py-2 text-[11px] md:text-sm font-medium transition-all cursor-pointer",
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
            onClick={() => setSelectedFilter("teams")}
            className={cn(
              "flex-1 md:flex-initial flex items-center justify-center gap-1.5 min-w-0 rounded-full px-1.5 py-1.5 md:px-4 md:py-2 text-[11px] md:text-sm font-medium transition-all cursor-pointer",
              selectedFilter === "teams"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span className="block sm:hidden truncate">Teams</span>
            <span className="hidden sm:block">Microsoft Teams</span>
            <span
              className={cn(
                "flex w-4 h-4 md:w-5 md:h-5 items-center justify-center rounded-full text-[10px] md:text-xs font-bold shrink-0",
                selectedFilter === "teams"
                  ? "bg-today-band text-link"
                  : "bg-pressed/80 text-textSecondary"
              )}
            >
              {countTeams}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedFilter("classroom")}
            className={cn(
              "flex-1 md:flex-initial flex items-center justify-center gap-1.5 min-w-0 rounded-full px-1.5 py-1.5 md:px-4 md:py-2 text-[11px] md:text-sm font-medium transition-all cursor-pointer",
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

      {/* 2. Course Cards (Skeuomorphic layered folder grid: max 2 folders per row on mobile) */}
      <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 xl:grid-cols-4 pt-6">
        {filteredCourses.map((course) => (
          <CourseCard
            key={course.id}
            course={course}
            stats={course.isDemo ? getCourseStats(course.code) : {dueText: `${items.filter(i=>i.courseId===course.id && i.personalProgress==="todo").length} to do`,updatesText: `${items.filter(i=>i.courseId===course.id).length} saved`}}
          />
        ))}

        {/* 3. "Connect a Source" Card */}
        <Link
          href="/settings?tab=account-connections"
          className="group relative flex min-h-[200px] sm:min-h-[240px] flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-border bg-surface/70 p-4 sm:p-6 text-center transition-all duration-300 hover:border-primary hover:bg-surface focus-visible:outline-hidden shadow-2xs hover:shadow-md"
        >
          <div className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-button-secondary text-textSecondary group-hover:bg-primary group-hover:text-primary-text transition-all shadow-2xs">
            <SoftPlusIcon className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <h3 className="mt-2.5 sm:mt-3 text-xs sm:text-sm font-bold text-textPrimary group-hover:text-link transition-colors">
            Connect a source
          </h3>
          <p className="mt-1 text-[10px] sm:text-xs text-muted max-w-[210px] leading-relaxed hidden sm:block">
            Connect Google Classroom, then sync your enrolled courses.
          </p>
        </Link>
      </div>

      {/* Empty Filter Fallback */}
      {filteredCourses.length === 0 && (
        <div className="py-16 text-center text-xs text-muted border border-dashed border-border rounded-2xl bg-surface p-8 space-y-2">
          <SoftBookIcon className="h-8 w-8 mx-auto text-textTertiary" />
          <p className="font-bold text-textPrimary">{courses.length ? "No matching courses found" : "No saved courses yet"}</p>
          <p className="text-muted">
            {courses.length ? "Try adjusting your provider filter above." : "Connect Google Classroom and use Sync now to retrieve your courses."}
          </p>
        </div>
      )}

      {/* 4. Footer Descriptive Text (Exact Baseline Match) */}
      <div className="pt-4 border-t border-hairline">
        <p className="text-[11px] text-muted leading-relaxed">
          Open a folder to see its requirements, materials and updates. Folder colors are personal and only change your view.
        </p>
      </div>
    </PageContainer>
  );
}
