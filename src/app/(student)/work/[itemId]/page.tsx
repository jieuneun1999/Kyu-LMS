"use client";

import { use, Suspense } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layouts/page-container";
import { ItemDetailHeader } from "@/components/organisms/item-detail-header";
import { SubmissionPanel } from "@/components/organisms/submission-panel";
import { useAcademicStore } from "@/stores/academic-store";
import { DEMO_CAPABILITIES } from "@/features/submissions/mock-data";
import {
  SoftFileTextIcon,
  SoftChevronLeftIcon,
  SoftDownloadIcon,
  SoftExternalLinkIcon,
  SoftShieldCheckIcon,
  SoftSparkleIcon,
} from "@/components/atoms";
import { useUIStore } from "@/stores/ui-store";

interface ItemDetailPageProps {
  params: Promise<{ itemId: string }>;
}

function ItemDetailContent({ params }: ItemDetailPageProps) {
  const resolvedParams = use(params);
  const { items } = useAcademicStore();
  const { openAIWithContext } = useUIStore();

  const item = items.find((i) => i.id === resolvedParams.itemId);

  if (!item) {
    return (
      <PageContainer className="py-16 text-center space-y-3">
        <h2 className="text-base font-semibold text-ink">Academic item not found</h2>
        <p className="text-xs text-muted">
          The requested coursework could not be located in your synchronized records.
        </p>
        <Link
          href="/work"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#265dad] hover:underline"
        >
          <SoftChevronLeftIcon className="h-3.5 w-3.5" />
          <span>Return to My Work</span>
        </Link>
      </PageContainer>
    );
  }

  const capability = DEMO_CAPABILITIES[item.id] || {
    provider: item.source === "google_classroom" ? "google_classroom" : "microsoft_teams",
    canSubmit: true,
    reason: "ready" as const,
    acceptedMimeTypes: ["application/pdf", "application/vnd.ms-excel", "application/zip"],
    maxBytes: 15000000,
    originalLmsUrl:
      item.source === "google_classroom"
        ? "https://classroom.google.com"
        : "https://teams.microsoft.com",
  };

  const providerLabel =
    item.source === "google_classroom"
      ? "Google Classroom"
      : item.source === "microsoft_teams"
      ? "Microsoft Teams"
      : "Personal Workspace";

  return (
    <PageContainer className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-[#FFFBEB] px-4 py-2.5 text-xs text-amber-900 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold">
            {item.source === "google_classroom"
              ? "Google add-on test"
              : item.source === "microsoft_teams"
              ? "Microsoft Teams sync"
              : "Personal Workspace"}
          </span>
          <span className="text-amber-400">·</span>
          <span className="text-amber-800">
            {item.isDemo ? "sandbox preview · not a live QCU class" : "official QCU course"}
          </span>
        </div>

        {capability?.originalLmsUrl && item.source !== "personal" && (
          <a
            href={capability.originalLmsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#265dad] hover:underline"
          >
            <span>Open in {providerLabel}</span>
            <SoftExternalLinkIcon className="h-3 w-3" />
          </a>
        )}
      </div>

      {/* Header and personal progress */}
      <ItemDetailHeader item={item} />

      {/* Main Grid: Instructions + Materials (Left) & Official Submission Engine (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Instructions and Course Materials */}
        <div className="space-y-5 lg:col-span-7">
          {/* Instructions Block */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Coursework Instructions
              </h2>
              <button
                type="button"
                onClick={() =>
                  openAIWithContext({
                    title: item.title,
                    itemId: item.id,
                    courseCode: item.courseCode,
                    url: `/work/${item.id}`,
                  })
                }
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#265dad] hover:underline cursor-pointer"
              >
                <SoftSparkleIcon className="h-3 w-3" />
                <span>Explain rubric with AI</span>
              </button>
            </div>
            <div className="prose prose-sm text-xs leading-relaxed text-ink space-y-3">
              <p>{item.description}</p>
              <p className="text-muted leading-relaxed">
                Ensure all packet configurations and test ping logs are clearly
                documented in your final submission document. Late submissions are
                subject to university departmental policies. Include code comments and sample test outputs in your submitted report.
              </p>
            </div>
          </div>

          {/* Reference Materials */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-5 space-y-3 shadow-2xs">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Reference Materials & Rubrics
            </h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/70 px-3.5 py-2.5 text-xs transition-colors hover:bg-slate-100/70">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1E3A8A]">
                    <SoftFileTextIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-medium text-gray-900 block">
                      {item.courseCode}_Topology_Diagram_Guide.pdf
                    </span>
                    <span className="text-[10px] text-faint">PDF document · 1.2 MB</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                  title="Download resource"
                >
                  <SoftDownloadIcon className="h-3.5 w-3.5 inline mr-1" />
                  Download
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/70 px-3.5 py-2.5 text-xs transition-colors hover:bg-slate-100/70">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#064E3B]">
                    <SoftFileTextIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-medium text-gray-900 block">
                      Lab_Report_Grading_Rubric.docx
                    </span>
                    <span className="text-[10px] text-faint">Word document · 420 KB</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                  title="Download template"
                >
                  <SoftDownloadIcon className="h-3.5 w-3.5 inline mr-1" />
                  Download
                </button>
              </div>
            </div>
          </div>

          {/* Submission Notice Explainer */}
          <div className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 text-xs text-slate-600 space-y-1.5 shadow-2xs">
            <div className="flex items-center gap-1.5 font-semibold text-gray-900">
              <SoftShieldCheckIcon className="h-4 w-4 text-[#265dad]" />
              <span>Official Turn-in Protocol</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              When you submit through this hub, your file is delivered directly to the institution&apos;s
              learning platform via authenticated APIs. Your instructor sees the exact submission timestamp
              and file metadata.
            </p>
          </div>
        </div>

        {/* Right Column: Transactional Submission Engine */}
        <div className="space-y-5 lg:col-span-5">
          <SubmissionPanel item={item} capability={capability} />
        </div>
      </div>
    </PageContainer>
  );
}

export default function ItemDetailPage({ params }: ItemDetailPageProps) {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <div className="py-12 text-center text-xs text-muted">
            Loading assignment details...
          </div>
        </PageContainer>
      }
    >
      <ItemDetailContent params={params} />
    </Suspense>
  );
}
