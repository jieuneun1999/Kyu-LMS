"use client";

import { use, Suspense, useEffect, useRef } from "react";
import { useIsDesktop } from "@/hooks/use-media-query";
import Link from "next/link";
import { useGoogleSubmission } from "@/hooks/use-google-submission";
import { academicDate } from "@/features/academic-items/schedule";
import type { AcademicItem } from "@/features/academic-items/types";
import { PageContainer } from "@/components/layouts/page-container";
import { KyuMascot } from "@/components/mascot/kyu-mascot";
import { ItemDetailHeader, ItemPersonalProgress } from "@/components/organisms/item-detail-header";
import { PersonalTaskActions } from "@/components/organisms/personal-task-actions";
import { SubmissionPanel } from "@/components/organisms/submission-panel";
import { useSimulatedSubmission } from "@/hooks/use-simulated-submission";
import { SIMULATED_COPY } from "@/features/submissions/panel-copy";
import { useAcademicStore } from "@/stores/academic-store";
import { useUIStore } from "@/stores/ui-store";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import {
  Calendar,
  ExternalLink,
  Sparkles,
  ChevronLeft,
} from "lucide-react";
import { sourceLabel } from "@/features/academic-items/provider-label";

interface ItemDetailPageProps {
  params: Promise<{ itemId: string }>;
}

function ItemDetailContent({ params }: ItemDetailPageProps) {
  const resolvedParams = use(params);
  const { items } = useAcademicStore();

  const item = items.find((i) => i.id === resolvedParams.itemId);

  if (!item) {
    return (
      <PageContainer className="py-16 text-center space-y-3">
        <h2 className="text-base font-semibold text-textPrimary">Academic item not found</h2>
        <p className="text-xs text-textSecondary">
          The requested item could not be found in your workspace.
        </p>
        <Link
          href="/work"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-link hover:underline"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Return to My Work</span>
        </Link>
      </PageContainer>
    );
  }

  if(item.source === "personal") return <PageContainer className="space-y-6 pb-20 md:pb-16">
    <ItemDetailHeader item={item} />
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
      <h2 className="text-sm font-bold text-textPrimary">Notes</h2>
      <p className="whitespace-pre-wrap break-words text-sm text-textSecondary">{item.description || "No notes added."}</p>
    </section>
    <PersonalTaskActions item={item} />
  </PageContainer>;

  return <AssignmentDetail key={item.id} item={item} />;
}

function AssignmentDetail({ item }: { item: AcademicItem }) {
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();
  const { openAIWithContext } = useUIStore();
  const mobileSheet = useRef<HTMLDialogElement>(null);
  const isDesktop = useIsDesktop();
  useEffect(() => { if (isDesktop) mobileSheet.current?.close(); }, [isDesktop]);
  const isLiveClassroom = item.source === "google_classroom";
  const submission = useGoogleSubmission(isLiveClassroom ? item.id : null);
  const isSimulated = item.source === "simulated_lms";
  const simulated = useSimulatedSubmission(isSimulated ? item.id : null);
  const live = isLiveClassroom ? submission : isSimulated ? simulated : undefined;
  const panelCopy = isSimulated ? SIMULATED_COPY : undefined;
  const sourceUrl = item.sourceUrl ?? item.providerLink;

  const providerLabel = sourceLabel(item.source, "Personal Workspace");

  // Course tag and resource icon use unified course color resolution (ADR-004 §4)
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

  const dueFormatted = item.dueAt
    ? "Due " + academicDate(item.dueAt, { dateStyle: "full", timeStyle: "short" }) + " · Manila"
    : "No deadline provided";

  return (
    <PageContainer className="space-y-6 pt-2 pb-20 md:pb-16">
      {/* 1. Top Breadcrumb & Environment Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 text-xs min-w-0">
        {/* Breadcrumb Navigation Trail */}
        <nav aria-label="Breadcrumbs" className="flex flex-wrap items-center gap-1.5 text-textSecondary min-w-0 max-w-full">
          <Link
            href="/home"
            className="hover:text-textPrimary transition-colors font-medium shrink-0"
          >
            Home
          </Link>
          <span className="text-textTertiary shrink-0">/</span>
          <Link
            href={`/courses/${item.courseId}`}
            className="hover:text-textPrimary transition-colors font-medium truncate max-w-[120px] sm:max-w-none"
          >
            {item.courseName}
          </Link>
          <span className="text-textTertiary shrink-0">/</span>
          <span className="text-textPrimary font-semibold truncate max-w-[150px] sm:max-w-none">
            {item.title}
          </span>
        </nav>

        {/* Top Right Actions: Sandbox Pill Badge & Mobile Submit Trigger */}
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <div className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-warning-bg border border-warning-border/60 px-3 py-1.5 text-[11px] font-medium text-warning shadow-2xs">
            <span className="truncate">
              {isLiveClassroom ? "Google Classroom · connected"
                : item.source === "simulated_lms" ? "Simulated Microsoft Teams · synthetic demo"
                : providerLabel}
            </span>
          </div>

          {/* Fixed / Upper-Right Mobile Action Button */}
          <button
            type="button"
            onClick={() => mobileSheet.current?.showModal()}
            className="lg:hidden inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-sm hover:bg-primary-hover active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>Submit</span>
          </button>
        </div>
      </div>

      {isLiveClassroom && item.stale && <p role="status" className="rounded-xl border border-warning-border bg-warning-bg p-3 text-sm text-warning">
        This is saved coursework. Sync again to check for changes from Google Classroom.
      </p>}

      {/* 2. Responsive Two-Column Layout (Left 65% / Right 35%) */}
      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-10 items-start">
        {/* LEFT COLUMN: Main Content Area (lg:col-span-8) */}
        <div className="space-y-6 sm:space-y-8 lg:col-span-8 min-w-0">
          {/* Header Block: Course Pill, Source Tag, Large Title & Meta Row */}
          <div className="space-y-3.5 min-w-0">
            {/* Tag row */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0">
              <span
                style={{
                  backgroundColor: visuals.cardBgHex,
                  borderColor: visuals.borderHex,
                  color: visuals.textHex,
                }}
                className="rounded-md border px-2.5 py-1 text-xs font-bold tracking-tight shadow-2xs max-w-full truncate transition-colors"
              >
                {item.courseName}
              </span>
              <span className="text-xs text-textTertiary font-medium">
                {`Assignment · ${providerLabel}`}
              </span>
            </div>

            {/* Assignment Title */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-textPrimary leading-tight break-words">
              {item.title}
            </h1>

            {/* Meta Pill & Open in LMS Row */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1 min-w-0">
              <KyuMascot pose="calendar" size={46} className="kyu-peek order-last -my-2 ml-auto" />
              {/* Due Date Gray Pill */}
              <div className="inline-flex max-w-full items-center gap-2 rounded-2xl sm:rounded-full bg-button-secondary/90 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-textSecondary shadow-2xs">
                <Calendar className="h-3.5 w-3.5 text-textSecondary shrink-0" />
                <span className="min-w-0 break-words">{dueFormatted}</span>
              </div>

              {/* Open in LMS Outlined Button */}
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] md:min-h-0 items-center justify-center gap-1.5 rounded-full border border-border/90 bg-surface px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-textSecondary shadow-2xs hover:bg-canvas hover:text-textPrimary hover:border-divider-dash transition-all cursor-pointer"
                >
                  <span>{`Open in ${providerLabel}`}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-textTertiary" />
                </a>
              )}
            </div>
            {(isLiveClassroom || isSimulated) && <ItemPersonalProgress item={item} />}
          </div>

          {/* Instructions Block (Free of heavy panels/borders, native typography) */}
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-textPrimary tracking-tight">
                Instructions
              </h2>
              <span className="text-xs text-textTertiary font-normal">
                From {providerLabel}
              </span>
            </div>

            <div className="text-sm text-textSecondary leading-relaxed space-y-3 font-normal break-words">
              <p>
                {item.description || (isLiveClassroom ? "No description provided in Google Classroom." : "No description provided.")}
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
                className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 py-1.5 md:py-0 text-xs font-semibold text-link hover:text-primary transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-link" />
                <span>Explain rubric with AI</span>
              </button>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Submission Engine (Desktop: lg:col-span-4, Mobile: in Bottom Sheet) */}
        <div className="hidden lg:block lg:col-span-4">
          <div className="sticky top-6">
            <SubmissionPanel key={item.id} item={item} live={live} copy={panelCopy} />
          </div>
        </div>
      </div>

      {/* Mobile Submission Flow: Sliding Bottom Sheet Modal */}
      <dialog
        ref={mobileSheet}
        aria-label="Submission panel"
        className="fixed inset-0 m-0 h-full w-full max-h-none max-w-none flex-col justify-end bg-transparent p-0 open:flex backdrop:bg-black/60 backdrop:backdrop-blur-xs lg:hidden"
        onClick={(event) => {
          if (event.target === event.currentTarget) mobileSheet.current?.close();
        }}
      >
          {/* Sliding sheet container with rounded-t-3xl and cubic-bezier transition */}
          <div className="relative w-full max-h-[90dvh] overflow-y-auto overscroll-contain overflow-x-hidden rounded-t-3xl bg-surface border-t border-border shadow-2xl p-4 sm:p-5 pb-8 sm:pb-12 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] animate-in slide-in-from-bottom">
            {/* Small drag-handle indicator at top */}
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border" />

            <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-border/60">
              <span className="text-xs font-bold text-textPrimary tracking-tight truncate">
                Coursework Submission Engine
              </span>
              <button
                type="button"
                onClick={() => mobileSheet.current?.close()}
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg p-1.5 text-textSecondary hover:bg-canvas hover:text-textPrimary transition-colors cursor-pointer text-sm"
                aria-label="Close sheet"
              >
                ✕
              </button>
            </div>

            {/* Submission State Machine UI inside Sheet */}
            <SubmissionPanel key={`mobile-${item.id}`} item={item} live={live} copy={panelCopy} />
          </div>
      </dialog>
    </PageContainer>
  );
}

export default function ItemDetailPage({ params }: ItemDetailPageProps) {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <div className="py-16 text-center text-xs text-textTertiary">
            Loading assignment details...
          </div>
        </PageContainer>
      }
    >
      <ItemDetailContent params={params} />
    </Suspense>
  );
}
