"use client";

import { use, Suspense } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layouts/page-container";
import { SubmissionPanel } from "@/components/organisms/submission-panel";
import { useAcademicStore } from "@/stores/academic-store";
import { useUIStore } from "@/stores/ui-store";
import { DEMO_CAPABILITIES } from "@/features/submissions/mock-data";
import {
  Calendar,
  FileText,
  ExternalLink,
  ArrowUpRight,
  Sparkles,
  ChevronLeft,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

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
        <h2 className="text-base font-semibold text-slate-900">Academic item not found</h2>
        <p className="text-xs text-slate-500">
          The requested coursework could not be located in your synchronized records.
        </p>
        <Link
          href="/work"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#265dad] hover:underline"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Return to My Work</span>
        </Link>
      </PageContainer>
    );
  }

  const capability = DEMO_CAPABILITIES[item.id] || {
    provider: item.source === "google_classroom" ? "google_classroom" : "microsoft_teams",
    canSubmit: item.source === "google_classroom",
    reason: (item.source === "google_classroom" ? "available" : "needs_admin_consent") as
      | "available"
      | "needs_admin_consent",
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

  // Course Theme Tag styling
  const isIM =
    item.courseCode === "IM201" ||
    item.courseName.toLowerCase().includes("information management") ||
    item.courseName.toLowerCase().includes("database");
  const isDSA =
    item.courseCode === "DSA301" ||
    item.courseCode === "DSA" ||
    item.courseName.toLowerCase().includes("data structures");
  const isPM =
    item.courseCode === "PM101" ||
    item.courseName.toLowerCase().includes("project management");
  const isOOP =
    item.courseCode === "OOP201" ||
    item.courseName.toLowerCase().includes("object oriented");

  const coursePillColor = isIM
    ? "bg-[#E8F5E9] text-[#1E392A]"
    : isDSA
    ? "bg-purple-100/70 text-purple-900"
    : isPM
    ? "bg-orange-100 text-orange-800"
    : isOOP
    ? "bg-slate-200 text-slate-800"
    : "bg-blue-100/70 text-blue-900";

  const resourceIconBg = isIM
    ? "bg-emerald-100/70 text-emerald-700"
    : isDSA
    ? "bg-purple-100/70 text-purple-700"
    : isPM
    ? "bg-orange-100 text-orange-700"
    : isOOP
    ? "bg-slate-200 text-slate-700"
    : "bg-blue-100/70 text-blue-700";

  const resourceTitle = isIM
    ? "SQL practice files"
    : isPM
    ? "Sprint_1_Backlog_Template.xlsx"
    : isOOP
    ? "OOP_Portfolio_Project_Guide.pdf"
    : `${item.courseCode}_Topology_Diagram_Guide.pdf`;

  const resourceSubtitle = isIM
    ? "Posted Oct 23, 2026 · opens in Google Classroom"
    : `Posted Oct 20, 2026 · opens in ${providerLabel}`;

  const dueFormatted = item.dueAt
    ? `Due ${format(item.dueAt, "EEE, MMM d, yyyy")} · in 4 days`
    : "Due soon";

  return (
    <PageContainer className="space-y-6 pt-2 pb-16">
      {/* 1. Top Breadcrumb & Environment Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Breadcrumb Navigation Trail */}
        <nav aria-label="Breadcrumbs" className="flex items-center gap-1.5 text-slate-500">
          <Link
            href="/home"
            className="hover:text-slate-900 transition-colors font-medium"
          >
            Home
          </Link>
          <span className="text-slate-300">/</span>
          <Link
            href={`/courses/${item.courseId}`}
            className="hover:text-slate-900 transition-colors font-medium truncate max-w-[160px] sm:max-w-none"
          >
            {item.courseName}
          </Link>
          <span className="text-slate-300">/</span>
          <span className="text-slate-900 font-semibold truncate max-w-[180px] sm:max-w-none">
            {item.title}
          </span>
        </nav>

        {/* Top Right Sandbox Pill Badge */}
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200/60 px-3 py-1 text-[11px] font-medium text-amber-900 shadow-2xs">
          <span>
            {item.source === "google_classroom"
              ? "Google add-on test · not a live QCU class"
              : "Microsoft Teams sync · sandbox preview"}
          </span>
        </div>
      </div>

      {/* 2. Responsive Two-Column Layout (Left 65% / Right 35%) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10 items-start">
        {/* LEFT COLUMN: Main Content Area (lg:col-span-8) */}
        <div className="space-y-8 lg:col-span-8">
          {/* Header Block: Course Pill, Source Tag, Large Title & Meta Row */}
          <div className="space-y-3.5">
            {/* Tag row */}
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-bold tracking-tight shadow-2xs",
                  coursePillColor
                )}
              >
                {item.courseName}
              </span>
              <span className="text-xs text-slate-400 font-medium">
                {`Assignment · ${providerLabel}`}
              </span>
            </div>

            {/* Assignment Title */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
              {item.title}
            </h1>

            {/* Meta Pill & Open in LMS Row */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {/* Due Date Gray Pill */}
              <div className="inline-flex items-center gap-2 rounded-full bg-slate-100/90 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs">
                <Calendar className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                <span>{dueFormatted}</span>
              </div>

              {/* Open in LMS Outlined Button */}
              {capability?.originalLmsUrl && (
                <a
                  href={capability.originalLmsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300 transition-all cursor-pointer"
                >
                  <span>{`Open in ${providerLabel}`}</span>
                  <ExternalLink className="h-3 w-3 text-slate-400" />
                </a>
              )}
            </div>
          </div>

          {/* Instructions Block (Free of heavy panels/borders, native typography) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                Instructions
              </h2>
              <span className="text-xs text-slate-400 font-normal">
                {`From ${providerLabel} · Demo content`}
              </span>
            </div>

            <div className="text-sm text-slate-700 leading-relaxed space-y-3 font-normal">
              <p>
                {item.description ||
                  "Use the practice database from the course update to write queries for each task on the worksheet."}
              </p>
              <p className="text-slate-600">
                Submit one PDF that shows each query and a screenshot of its result. Name
                the file with your last name.
              </p>
            </div>

            {/* AI Rubric Explanation Helper */}
            <div className="pt-1">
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
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#265dad] hover:text-[#1e4a8a] transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#265dad]" />
                <span>Explain rubric with AI</span>
              </button>
            </div>
          </div>

          {/* Resources Section (Soft, Borderless Cards) */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">
              Resources
            </h3>

            <div className="space-y-2.5">
              <a
                href={capability?.originalLmsUrl || "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between rounded-xl bg-slate-50 p-4 transition-all hover:bg-slate-100/80 cursor-pointer shadow-2xs"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-2xs",
                      resourceIconBg
                    )}
                  >
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-slate-900 group-hover:text-black transition-colors block">
                      {resourceTitle}
                    </span>
                    <span className="text-xs text-slate-500 block mt-0.5">
                      {resourceSubtitle}
                    </span>
                  </div>
                </div>

                <div className="p-1 rounded-lg text-slate-400 group-hover:text-slate-700 transition-colors">
                  <ArrowUpRight className="h-4 w-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </a>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Submission Engine & Source Details (lg:col-span-4) */}
        <div className="lg:col-span-4">
          <div className="sticky top-6">
            <SubmissionPanel key={item.id} item={item} capability={capability} />
          </div>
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
          <div className="py-16 text-center text-xs text-slate-400">
            Loading assignment details...
          </div>
        </PageContainer>
      }
    >
      <ItemDetailContent params={params} />
    </Suspense>
  );
}
