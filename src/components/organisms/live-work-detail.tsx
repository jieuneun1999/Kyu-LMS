"use client";
import { PageContainer } from "@/components/layouts/page-container";
import { ItemDetailHeader } from "./item-detail-header";
import { GoogleSubmissionPanel } from "./google-submission-panel";
import type { AcademicItem } from "@/features/academic-items/types";
import { academicDate } from "@/features/academic-items/schedule";

export function LiveWorkDetail({item}:{item:AcademicItem}) {
  return <PageContainer className="space-y-6 pb-16">
    <ItemDetailHeader item={item}/>
    {item.stale && <p role="status" className="rounded-xl border border-warning-border bg-warning-bg p-3 text-sm text-warning">This is saved coursework. Google access or source data changed; sync again to check for updates.</p>}
    <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
      <h2 className="text-sm font-bold text-textPrimary">Assignment details</h2>
      <p className="whitespace-pre-wrap break-words text-sm text-textSecondary">{item.description || "No description provided in Google Classroom."}</p>
      <p className="text-xs text-textSecondary">{item.dueAt ? "Due "+academicDate(item.dueAt,{dateStyle:"full",timeStyle:"short"})+" · Manila" : "No deadline provided."}</p>
    </section>
    <GoogleSubmissionPanel key={item.id} item={item} />
  </PageContainer>;
}
