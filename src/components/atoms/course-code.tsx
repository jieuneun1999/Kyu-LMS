"use client";

import { cn } from "@/lib/utils";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";

interface CourseCodeProps {
  code: string;
  courseId?: string;
  className?: string;
}

export function CourseCode({ code, courseId, className }: CourseCodeProps) {
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();

  const visuals = resolveCourseVisuals({
    course: { id: courseId, code },
    courseColors,
    customCourseColors,
    workspaceTheme,
    workspaceFrame,
    isDark,
  });

  return (
    <span
      style={{
        backgroundColor: visuals.cardBgHex,
        borderColor: visuals.borderHex,
        color: visuals.textHex,
      }}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-mono font-bold transition-colors",
        className
      )}
    >
      {code}
    </span>
  );
}
