"use client";
import { PageContainer } from "@/components/layouts/page-container";
import { ItemDetailHeader } from "./item-detail-header";
import type { AcademicItem } from "@/features/academic-items/types";
import { academicDate } from "@/features/academic-items/schedule";

export function LiveWorkDetail({item}:{item:AcademicItem}) {
  const sourceStates:Record<string,string>={NEW:"Not accessed",CREATED:"Created in Google Classroom",TURNED_IN:"Turned in",RETURNED:"Returned by teacher",RECLAIMED_BY_STUDENT:"Reclaimed by student"};
  return <PageContainer className="space-y-6 pb-16">
    <ItemDetailHeader item={item}/>
    {item.stale && <p role="status" className="rounded-xl border border-warning-border bg-warning-bg p-3 text-sm text-warning">This is saved coursework. Google access or source data changed; sync again to check for updates.</p>}
    <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
      <h2 className="text-sm font-bold text-textPrimary">Assignment details</h2>
      <p className="whitespace-pre-wrap break-words text-sm text-textSecondary">{item.description || "No description provided in Google Classroom."}</p>
      <p className="text-xs text-textSecondary">{item.dueAt ? "Due "+academicDate(item.dueAt,{dateStyle:"full",timeStyle:"short"})+" · Manila" : "No deadline provided."}</p>
    </section>
    <section className="rounded-2xl border border-border bg-surface p-5 space-y-3 text-xs text-textSecondary">
      <h2 className="text-sm font-bold text-textPrimary">Google Classroom status</h2>
      <p>{item.googleSubmissionState ? sourceStates[item.googleSubmissionState] : "Submission status unavailable. Check Google Classroom."}</p>
      {item.lastVerifiedAt && <p>Read from Google {academicDate(item.lastVerifiedAt,{dateStyle:"medium",timeStyle:"short"})} · Manila{item.stale?" · saved status may be stale":""}</p>}
      <p>Marking Done updates your Kyu checklist. Submit and manage attachments in Google Classroom.</p>
      {item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 font-bold text-primary-text">Open in Google Classroom ↗</a> : <p>The source did not provide a direct link. Open this course in Google Classroom.</p>}
    </section>
  </PageContainer>;
}
