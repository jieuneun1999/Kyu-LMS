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
        <div className="inline-flex items-center rounded-full bg-[#F3F4F6] p-1 border border-slate-200/60 text-xs overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setSelectedFilter("all")}
            className={cn(
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold transition-all cursor-pointer shrink-0",
              selectedFilter === "all"
                ? "bg-white text-gray-900 shadow-sm font-bold"
                : "text-gray-500 hover:text-gray-900"
            )}
          >
            <span>All</span>
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold",
                selectedFilter === "all"
                  ? "bg-blue-100 text-blue-900"
                  : "bg-slate-200/80 text-slate-700"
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
                ? "bg-white text-gray-900 shadow-sm font-bold"
                : "text-gray-500 hover:text-gray-900"
            )}
          >
            <span>Microsoft Teams</span>
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold",
                selectedFilter === "teams"
                  ? "bg-blue-100 text-blue-900"
                  : "bg-slate-200/80 text-slate-700"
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
                ? "bg-white text-gray-900 shadow-sm font-bold"
                : "text-gray-500 hover:text-gray-900"
            )}
          >
            <span>Google Classroom</span>
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold",
                selectedFilter === "classroom"
                  ? "bg-blue-100 text-blue-900"
                  : "bg-slate-200/80 text-slate-700"
              )}
            >
              {countClassroom}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Course Cards (Exact Layered Folder Architecture matching Baseline PDF) */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 pt-2">
        {filteredCourses.map((course) => (
          <CourseCard
            key={course.id}
            course={course}
            stats={getCourseStats(course.code)}
          />
        ))}

        {/* 3. "Connect a Source" Card (Dashed physical folder style matching PDF) */}
        <Link
          href="/settings"
          className="group relative flex min-h-[240px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white/70 p-6 text-center transition-all duration-300 hover:border-[#265dad] hover:bg-white focus-visible:outline-hidden shadow-2xs hover:shadow-md mt-6"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 group-hover:bg-[#265dad] group-hover:text-white transition-all shadow-2xs">
            <SoftPlusIcon className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-gray-900 group-hover:text-[#265dad] transition-colors">
            Connect a source
          </h3>
          <p className="mt-1 text-xs text-muted max-w-[210px] leading-relaxed">
            Link Google Classroom or Microsoft Teams to bring in real courses.
          </p>
        </Link>
      </div>

      {/* Empty Filter Fallback */}
      {filteredCourses.length === 0 && (
        <div className="py-16 text-center text-xs text-muted border border-dashed border-slate-200 rounded-2xl bg-white p-8 space-y-2">
          <SoftBookIcon className="h-8 w-8 mx-auto text-slate-300" />
          <p className="font-bold text-gray-900">No matching courses found</p>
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
