"use client";

import { cn } from "@/lib/utils";
import { useThemeStore } from "@/stores/theme-store";
import { getPastelScheme } from "@/lib/course-pastels";

interface CourseCodeProps {
  code: string;
  courseId?: string;
  className?: string;
}

export function CourseCode({ code, courseId, className }: CourseCodeProps) {
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);

  const resolvedCourseId =
    courseId ||
    (code === "NET101"
      ? "course-net101"
      : code === "IM201" || code.toLowerCase().includes("info")
      ? "course-im201"
      : code === "DSA301" || code === "DSA"
      ? "course-dsa301"
      : code === "PM101" || code.toLowerCase().includes("pm")
      ? "course-pm101"
      : code === "OOP201" || code.toLowerCase().includes("oop")
      ? "course-oop201"
      : "course-net101");

  const colorKey = courseColors[resolvedCourseId] || "campus-blue";
  const pastel = getPastelScheme(colorKey);
  const storeCustom =
    customCourseColors[resolvedCourseId] ||
    customCourseColors[code] ||
    (code.includes("IM") ? customCourseColors["course-im201"] : undefined);

  return (
    <span
      style={{
        ["--custom-front" as string]: storeCustom?.layer1,
        ["--custom-back" as string]: storeCustom?.layer2,
        ["--custom-text" as string]: storeCustom?.layer3,
        ["--default-bg" as string]: pastel.cardBgHex,
        ["--default-border" as string]: pastel.borderHex,
        ["--default-text" as string]: pastel.textHex,
      }}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-mono font-bold transition-colors",
        "bg-[var(--custom-front,var(--default-bg))]",
        "border-[var(--custom-back,var(--default-border))]",
        "text-[var(--custom-text,var(--default-text))]",
        className
      )}
    >
      {code}
    </span>
  );
}
