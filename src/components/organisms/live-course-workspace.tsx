"use client";
import Link from "next/link";
import { PageContainer } from "@/components/layouts/page-container";
import { AcademicItemRow } from "@/components/molecules/academic-item-row";
import type { Course } from "@/features/courses/types";
import type { AcademicItem } from "@/features/academic-items/types";
import { academicDate } from "@/features/academic-items/schedule";

export function LiveCourseWorkspace({course,items}:{course:Course;items:AcademicItem[]}) {
  return <PageContainer className="space-y-6 pb-16">
    <Link href="/courses" className="text-xs font-semibold text-link hover:underline">← Return to Courses</Link>
    <header className="rounded-2xl border border-border bg-surface p-5 space-y-2">
      <p className="text-xs font-semibold text-textSecondary">Google Classroom · {course.stale ? "Saved data may be stale" : "Read-only source"}</p>
      <h1 className="text-2xl font-black tracking-tight text-textPrimary break-words">{course.name}</h1>
      <p className="text-sm text-textSecondary break-words">{course.code}</p>
      {course.lastSyncedAt && <p className="text-xs text-textSecondary">Last retrieved {academicDate(course.lastSyncedAt,{dateStyle:"medium",timeStyle:"short"})} · Manila</p>}
      {course.sourceUrl && <a href={course.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-semibold text-link hover:underline">Open in Google Classroom ↗</a>}
    </header>
    <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
      <h2 className="text-sm font-bold text-textPrimary">Coursework and personal tasks · {items.length}</h2>
      <p className="text-xs text-textSecondary">Your Kyu To do/Done checklist is separate from Google submission. New teacher posts appear after you sync.</p>
      {items.length ? <div className="divide-y divide-border">{items.map(item=><AcademicItemRow key={item.id} item={item}/>)}</div> : <p className="text-sm text-textSecondary">No published coursework has been saved for this course. <Link href="/settings?tab=account-connections" className="text-link underline">Check connection and sync</Link></p>}
    </section>
    <p className="text-xs text-textSecondary">Course materials and announcements are available in Google Classroom.</p>
  </PageContainer>;
}
