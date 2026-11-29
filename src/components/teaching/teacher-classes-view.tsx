"use client";

import { useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layouts/page-container";
import { KyuMascot, KyuEmptyState } from "@/components/mascot/kyu-mascot";
import { useAcademicStore } from "@/stores/academic-store";
import { CourseCard } from "@/components/molecules/course-card";
import { TeacherAssignmentForm } from "@/components/organisms/teacher-assignment-card";
import { SoftPlusIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";
import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";
import {
  managedClassrooms,
  teacherActivities,
  teacherAnnouncements,
} from "@/features/teaching/workspace-data";

export function TeacherClassesView() {
  const { courses, items, events } = useAcademicStore();
  const [selectedFilter, setSelectedFilter] = useState<"all" | "google_classroom" | "simulated_lms">("all");
  const [postOpen, setPostOpen] = useState(false);

  const classes = managedClassrooms(courses);
  const activities = teacherActivities(items, courses);
  const announcements = teacherAnnouncements(events, courses);

  const postableClasses = classes.filter(
    (c) => c.classroomRole === "teacher" && !c.stale && !c.isDemo
  );

  const countAll = classes.length;
  const countClassroom = classes.filter((c) => c.provider === "google_classroom").length;
  const countSimulated = classes.filter((c) => c.provider === "simulated_lms").length;

  const filteredClasses = classes.filter((course) => {
    if (selectedFilter === "google_classroom" && course.provider !== "google_classroom") return false;
    if (selectedFilter === "simulated_lms" && course.provider !== "simulated_lms") return false;
    return true;
  });

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-hairline pb-4">
        <div className="relative w-fit pr-[68px]">
          <KyuMascot pose="graduate" size={60} flip className="kyu-peek absolute bottom-0 right-0" />
          <h1 className="text-2xl font-black tracking-tight text-ink md:text-3xl">
            My Classes
          </h1>
          <p className="mt-1 text-xs text-muted font-medium">
            {classes.length} managed {classes.length === 1 ? "class" : "classes"} · Teacher workspace
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {countSimulated > 0 && (
            <div className="flex flex-nowrap items-center gap-1 rounded-full bg-segment p-1 border border-border/60">
              {(
                [
                  { key: "all", label: "All", count: countAll },
                  { key: "google_classroom", label: "Classroom", count: countClassroom },
                  { key: "simulated_lms", label: SIMULATED_LABEL, count: countSimulated },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedFilter(tab.key)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                    selectedFilter === tab.key
                      ? "bg-surface text-textPrimary shadow-sm font-bold"
                      : "text-textSecondary hover:text-textPrimary"
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="rounded-full bg-pressed/80 px-1.5 py-0.5 text-[10px] font-bold text-textSecondary">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
          )}

          {postableClasses.length > 0 && (
            <button
              type="button"
              onClick={() => setPostOpen(true)}
              className="group inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover transition-colors cursor-pointer"
            >
              <SoftPlusIcon className="h-3.5 w-3.5 shrink-0" />
              <span>New assignment</span>
            </button>
          )}
        </div>
      </div>

      {filteredClasses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-8">
          <KyuEmptyState pose="reading" title="No managed classrooms found">
            <p>
              {classes.length
                ? "Try clearing the provider filter above."
                : "Connect Google Classroom as a teacher in Settings and run Sync now."}
            </p>
          </KyuEmptyState>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4 pt-6">
          {filteredClasses.map((course) => {
            const classActivityCount = activities.filter((a) => a.courseId === course.id).length;
            const classAnnouncementCount = announcements.filter((a) => a.courseId === course.id).length;
            return (
              <CourseCard
                key={course.id}
                course={course}
                href={`/teacher/classes/${course.id}`}
                secondarySubtitle={
                  course.section && course.section !== course.code
                    ? `${course.code} · ${course.section}`
                    : course.code
                }
                stats={{
                  dueText: `${classActivityCount} ${classActivityCount === 1 ? "activity" : "activities"}`,
                  updatesText: `${classAnnouncementCount} ${classAnnouncementCount === 1 ? "update" : "updates"}`,
                }}
              />
            );
          })}

          <Link
            href="/settings?tab=account-connections"
            className="group relative flex min-h-[200px] sm:min-h-[240px] flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-border bg-surface/70 p-4 sm:p-6 text-center transition-all duration-300 hover:border-primary hover:bg-surface focus-visible:outline-hidden shadow-2xs hover:shadow-md"
          >
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-button-secondary text-textSecondary group-hover:bg-primary group-hover:text-primary-text transition-all shadow-2xs">
              <SoftPlusIcon className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <h2 className="mt-2.5 sm:mt-3 text-xs sm:text-sm font-bold text-textPrimary group-hover:text-link transition-colors">
              Manage connections
            </h2>
            <p className="mt-1 text-[10px] sm:text-xs text-muted max-w-[210px] leading-relaxed hidden sm:block">
              Sync Google Classroom or update Classroom permissions.
            </p>
          </Link>
        </div>
      )}

      {postOpen && postableClasses.length > 0 && (
        <TeacherAssignmentForm courses={postableClasses} onClose={() => setPostOpen(false)} />
      )}
    </PageContainer>
  );
}
