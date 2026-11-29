"use client";

import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { KyuEmptyState, KyuPeek } from "@/components/mascot/kyu-mascot";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import type { AcademicItem, PersonalProgress } from "@/features/academic-items/types";

interface NextUpSectionProps {
  items: AcademicItem[];
  className?: string;
}

export function NextUpSection({ items, className }: NextUpSectionProps) {
  const pendingIds = useAcademicStore(s => s.pendingIds);
  const updatePersonalProgress = useAcademicStore((s) => s.updatePersonalProgress);
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();

  const displayItems = [...items]
    .sort((a,b)=>(a.dueAt?.getTime() ?? Infinity)-(b.dueAt?.getTime() ?? Infinity)).slice(0,3);

  const handleToggle = (itemId: string, current: PersonalProgress) => {
    const next: PersonalProgress = current === "done" ? "todo" : "done";
    void updatePersonalProgress(itemId, next);
  };

  return (
    <section className={cn("space-y-4", className)}>
      {/* Section Header */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-textPrimary transition-colors duration-300">
            Next Up
          </h2>
          <span className="text-xs font-medium text-textTertiary transition-colors duration-300">
            Mark done updates your checklist only. It doesn&apos;t submit.
          </span>
        </div>

        <Link
          href="/work"
          className="inline-flex min-h-[44px] md:min-h-0 -my-1.5 md:my-0 self-start sm:self-auto items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0 group transition-colors duration-300"
        >
          <span>View all work</span>
          <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* Horizontal Grid of 3 Task Cards */}
      <div className="isolate grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 md:gap-6">
        {displayItems.length === 0 && <KyuEmptyState pose="celebrate" className="md:col-span-3" title="You have no outstanding work.">Everything is turned in. Nice.</KyuEmptyState>}
        {displayItems.map((item, index) => {
          const visuals = resolveCourseVisuals({
            course: {
              id: item.courseId,
              code: item.courseCode,
              name: item.courseName,
            },
            courseColors,
            customCourseColors,
            workspaceTheme,
            workspaceFrame,
            isDark,
          });
          const isDone = item.personalProgress === "done";

          const dueDayLabel = item.dueAt ? new Intl.DateTimeFormat("en-PH",{timeZone:"Asia/Manila",month:"short",day:"numeric"}).format(item.dueAt) : "No due date";

          const platformSubtitle =
            item.source === "google_classroom"
              ? `${item.courseName} · Google Classroom${item.stale ? " · Stale" : ""}`
              : item.source === "simulated_lms"
              ? `${item.courseName} · Simulated Microsoft Teams${item.stale ? " · Stale" : ""}`
              : item.source === "microsoft_teams"
              ? `${item.courseName} · Microsoft Teams`
              : `${item.courseName} · Personal task · Saved in Kyu`;

          return (
            <div
              key={item.id}
              className="group relative min-w-0 rounded-2xl bg-surface p-4 sm:p-5 transition-colors duration-300 shadow-sm border border-border flex flex-col justify-between"
            >
              {index === 1 && <KyuPeek pose="peek" size={70} side="right" inset={18} flip={false} />}
              {/* Top Row: Course Tag + Due Date */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
                <span
                  style={{
                    backgroundColor: visuals.cardBgHex,
                    borderColor: visuals.borderHex,
                    color: visuals.textHex,
                  }}
                  className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-tight transition-colors duration-300"
                >
                  <span
                    style={{ backgroundColor: visuals.dotHex }}
                    className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300"
                  />
                  <span className="truncate">{item.courseCode}</span>
                </span>

                <span className="font-mono text-xs font-bold text-textSecondary uppercase shrink-0 transition-colors duration-300">
                  {dueDayLabel}
                </span>
              </div>

              {/* Middle Content Stack: Title -> LMS Source */}
              <div className="my-3.5 sm:my-4 space-y-1.5 min-w-0">
                <Link
                  href={`/work/${item.id}`}
                  className={cn(
                    "block text-base font-bold tracking-tight text-textPrimary hover:text-link transition-colors duration-300 leading-snug line-clamp-2 break-words",
                    isDone && "line-through text-textTertiary"
                  )}
                >
                  {item.title}
                </Link>
                <p className="text-xs text-textSecondary font-normal line-clamp-2 break-words transition-colors duration-300">
                  {platformSubtitle}
                </p>
              </div>

              {/* Bottom: "Mark done" Button Placed Below the Assignment Title & Source */}
              <button
                type="button"
                disabled={pendingIds.includes(item.id)}
                aria-pressed={isDone}
                onClick={() => handleToggle(item.id, item.personalProgress)}
                className={cn(
                  "w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-semibold transition-all duration-300 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 mt-auto",
                  isDone
                    ? "bg-done-bg text-done-text hover:bg-done-border/60 border border-done-border"
                    : "bg-button-secondary hover:bg-pressed text-textPrimary border border-border shadow-2xs"
                )}
                title="Toggle personal checklist state"
              >
                {isDone ? (
                  <>
                    <div className="flex h-4 w-4 items-center justify-center rounded-full bg-done text-surface">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </div>
                    <span>Done</span>
                  </>
                ) : (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-divider-dash group-hover:border-textSecondary" />
                    <span>Mark done</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
