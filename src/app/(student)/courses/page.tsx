"use client";

import { useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layouts/page-container";
import { useAcademicStore } from "@/stores/academic-store";
import { CourseCard } from "@/components/molecules/course-card";
import { SoftPlusIcon, SoftBookIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";

export default function CoursesPage() {
  const { courses } = useAcademicStore();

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
            3 courses from 2 sources. Demo workspace, not synced
          </p>
        </div>

        {/* Filter Tabs: Soft Pill Container */}
        <div className="inline-flex items-center rounded-full bg-segment p-1 border border-border/60 text-xs overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setSelectedFilter("all")}
            className={cn(
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold transition-all cursor-pointer shrink-0",
              selectedFilter === "all"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span>All</span>
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold",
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
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold transition-all cursor-pointer shrink-0",
              selectedFilter === "teams"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span>Microsoft Teams</span>
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold",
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
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold transition-all cursor-pointer shrink-0",
              selectedFilter === "classroom"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span>Google Classroom</span>
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold",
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

      {/* 2. Course Cards (Skeuomorphic layered folder grid) */}
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 pt-6">
        {filteredCourses.map((course) => (
          <CourseCard
            key={course.id}
            course={course}
            stats={getCourseStats(course.code)}
          />
        ))}

        {/* 3. "Connect a Source" Card */}
        <Link
          href="/settings"
          className="group relative flex min-h-[260px] flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-border bg-surface/70 p-6 text-center transition-all duration-300 hover:border-primary hover:bg-surface focus-visible:outline-hidden shadow-2xs hover:shadow-md"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-button-secondary text-textSecondary group-hover:bg-primary group-hover:text-primary-text transition-all shadow-2xs">
            <SoftPlusIcon className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-textPrimary group-hover:text-link transition-colors">
            Connect a source
          </h3>
          <p className="mt-1 text-xs text-muted max-w-[210px] leading-relaxed">
            Link Google Classroom or Microsoft Teams to bring in real courses.
          </p>
        </Link>
      </div>

      {/* Empty Filter Fallback */}
      {filteredCourses.length === 0 && (
        <div className="py-16 text-center text-xs text-muted border border-dashed border-border rounded-2xl bg-surface p-8 space-y-2">
          <SoftBookIcon className="h-8 w-8 mx-auto text-textTertiary" />
          <p className="font-bold text-textPrimary">No matching courses found</p>
          <p className="text-muted">
            Try adjusting your provider filter above.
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
