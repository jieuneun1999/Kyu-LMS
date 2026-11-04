"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import {
  SoftSparkleIcon,
  SoftCloseIcon,
  SoftSendIcon,
  SoftFileTextIcon,
  SoftBookIcon,
  SoftArrowRightIcon,
  SoftPinIcon,
  SoftExternalLinkIcon,
  SoftShieldAlertIcon,
} from "@/components/atoms";
import { cn } from "@/lib/utils";
import { DEMO_STUDENT } from "@/lib/constants";

interface ActionButton {
  label: string;
  href: string;
  icon?: "document" | "course" | "external";
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  contextTag?: string;
  actions?: ActionButton[];
  timestamp: Date;
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "m-welcome",
    role: "assistant",
    content:
      `Hello ${DEMO_STUDENT.firstName}! I am your read-only academic study assistant. I synthesize instructions, clarify grading rubrics, and track deadlines from your enrolled QCU courses and synced LMS records.\n\nHow can I assist your coursework today?`,
    actions: [
      {
        label: "Open NET101 Lab 4",
        href: "/work/demo-net-101",
        icon: "document",
      },
      {
        label: "Open SQL Normalization",
        href: "/work/demo-im-201",
        icon: "document",
      },
    ],
    timestamp: new Date("2026-10-24T14:00:00+08:00"),
  },
];

const SUGGESTED_QUERIES = [
  "What's due this week?",
  "Summarize NET101 updates",
  "Explain rubric for Lab 4",
  "Review 3NF normalization rules",
  "Check pending assignments",
  "Midterm room assignments",
];

export function AIDrawer() {
  const { aiDrawerOpen, setAIDrawerOpen, aiContext, setAIContext } = useUIStore();
  const { courses, items } = useAcademicStore();

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll chat to latest message
  useEffect(() => {
    if (aiDrawerOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isTyping, aiDrawerOpen]);

  // Focus input and ESC listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && aiDrawerOpen) {
        setAIDrawerOpen(false);
      }
    };
    if (aiDrawerOpen) {
      window.addEventListener("keydown", handleKeyDown);
      setTimeout(() => inputRef.current?.focus(), 150);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [aiDrawerOpen, setAIDrawerOpen]);

  if (!aiDrawerOpen) return null;

  const handleSendMessage = (textToSend: string) => {
    const query = textToSend.trim();
    if (!query) return;

    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: "user",
      content: query,
      contextTag: aiContext ? aiContext.title : undefined,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsTyping(true);

    // Simulate realistic AI generation with context awareness
    setTimeout(() => {
      const qLower = query.toLowerCase();
      let replyContent = "";
      let replyActions: ActionButton[] | undefined = undefined;

      // Check context or specific query patterns
      if (
        aiContext?.title.toLowerCase().includes("routing") ||
        aiContext?.title.toLowerCase().includes("net101") ||
        qLower.includes("net101") ||
        qLower.includes("routing") ||
        qLower.includes("lab 4")
      ) {
        replyContent =
          "Regarding **NET101: Lab Exercise 4 (OSPF Dynamic Routing Configuration)**:\n\n" +
          "• **Core Objective:** Establish single-area OSPF routing across 3 subnet branches in Cisco Packet Tracer.\n" +
          "• **Key Deliverable:** Export the configured `.pkt` workspace along with a PDF report showing output tables for `show ip route` and full ICMP ping verification.\n" +
          "• **Deadline Note:** Professor Santos announced an extension to **Wednesday, Oct 28 at 11:59 PM** via Microsoft Teams.\n\n" +
          "Remember to submit via the Official LMS Submission card once your packet test logs are complete.";
        replyActions = [
          {
            label: "Open item >",
            href: "/work/demo-net-101",
            icon: "document",
          },
          {
            label: "View NET101 Course",
            href: "/courses/course-net101",
            icon: "course",
          },
        ];
      } else if (
        aiContext?.title.toLowerCase().includes("sql") ||
        aiContext?.title.toLowerCase().includes("normalization") ||
        qLower.includes("sql") ||
        qLower.includes("normalization") ||
        qLower.includes("im201")
      ) {
        replyContent =
          "For **IM201: Relational Schema & Normalization Exercise**:\n\n" +
          "1. **1NF:** Remove repeated group fields and establish atomic attributes for patient and physician columns.\n" +
          "2. **2NF:** Separate partial dependencies on composite keys (`AppointmentID`, `PatientID`).\n" +
          "3. **3NF:** Eliminate transitive dependencies such as `DepartmentCode → DepartmentName` into lookup tables.\n\n" +
          "The updated hospital practice CSV dataset is available in your course workspace.";
        replyActions = [
          {
            label: "Open item >",
            href: "/work/demo-im-201",
            icon: "document",
          },
          {
            label: "View IM201 Course",
            href: "/courses/course-im201",
            icon: "course",
          },
        ];
      } else if (
        qLower.includes("due") ||
        qLower.includes("deadline") ||
        qLower.includes("week")
      ) {
        replyContent =
          "Here is your upcoming schedule for **This Week**:\n\n" +
          "• **Mon, Oct 26 · 5:00 PM:** Midterm Review Checklist (CS202 · Google Classroom)\n" +
          "• **Wed, Oct 28 · 11:59 PM:** Lab Exercise 4: OSPF Routing (NET101 · Microsoft Teams)\n" +
          "• **Fri, Oct 30 · 11:59 PM:** Relational Normalization 3 (IM201 · Google Classroom)\n\n" +
          "Your current Personal Progress reflects 1 task In Progress and 2 To Do.";
        replyActions = [
          {
            label: "Open My Work >",
            href: "/work",
            icon: "document",
          },
        ];
      } else if (qLower.includes("update") || qLower.includes("announcement")) {
        replyContent =
          "Recent broadcasts from your instructors:\n\n" +
          "• **NET101 (Prof. Santos):** Lab Exercise 4 deadline extension confirmed to Oct 28.\n" +
          "• **IM201 (Engr. Cruz):** Normalization practice CSV dataset uploaded to classroom drive.\n" +
          "• **QCU IT Advisory:** Scheduled portal maintenance this Sunday 1:00 AM – 5:00 AM.";
        replyActions = [
          {
            label: "View All Updates >",
            href: "/updates",
            icon: "document",
          },
        ];
      } else {
        replyContent =
          `I analyzed your question regarding "${query}" across your enrolled courses (${courses
            .map((c) => c.code)
            .join(", ")}).\n\n` +
          "According to your synchronized course materials and syllabus, all assignments follow standard QCU academic rubrics. Check the attached references in your course workspace for complete grading criteria.";
        replyActions = [
          {
            label: "Open Courses Directory >",
            href: "/courses",
            icon: "course",
          },
        ];
      }

      const aiResponse: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: replyContent,
        actions: replyActions,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, aiResponse]);
      setIsTyping(false);
    }, 750);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(input);
  };

  const handleClearContext = () => {
    setAIContext(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ask AI assistant"
      className="fixed inset-0 z-50 flex justify-end bg-ink/30 backdrop-blur-xs transition-opacity"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setAIDrawerOpen(false);
        }
      }}
    >
      {/* Slide-over Panel (Desktop: rounded-l-3xl with shadow-2xl, Mobile: rounded-t-3xl bottom sheet) */}
      <div className="flex h-full w-full max-w-md flex-col border-l border-hairline bg-surface shadow-2xl transition-transform duration-300 ease-out md:rounded-l-3xl max-sm:h-[92vh] max-sm:self-end max-sm:rounded-t-3xl max-sm:border-t overflow-hidden">
        {/* 1. Panel Header (Exact Baseline Title & Subtitle) */}
        <div className="flex items-center justify-between border-b border-hairline px-4 py-3.5 bg-canvas/40">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#265dad]/10 text-[#265dad]">
              <SoftSparkleIcon className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-ink">
                Ask AI
              </h2>
              <p className="text-[11px] text-muted leading-tight">
                Read-only - answers from your Hub records
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAIDrawerOpen(false)}
            className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-[#265dad] cursor-pointer"
            aria-label="Dismiss and close panel"
          >
            <SoftCloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* 2. Pinned Context Badge (when opened from an assignment or course) */}
        {aiContext && (
          <div className="flex items-center justify-between border-b border-[#265dad]/20 bg-blue-50/50 px-4 py-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <SoftPinIcon className="h-3.5 w-3.5 text-[#265dad] shrink-0" />
              <span className="font-semibold text-[#265dad] shrink-0">
                Context:
              </span>
              <span className="font-medium text-ink truncate">
                {aiContext.title}
              </span>
              {aiContext.courseCode && (
                <span className="rounded bg-canvas/80 border border-hairline px-1.5 py-0.2 text-[10px] font-mono text-muted shrink-0">
                  {aiContext.courseCode}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleClearContext}
              title="Clear active context"
              className="ml-2 rounded p-1 text-[#265dad] hover:bg-[#265dad]/10 transition-colors cursor-pointer"
            >
              <SoftCloseIcon className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* 3. Messages Chat Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m) => {
            const isUser = m.role === "user";
            return (
              <div
                key={m.id}
                className={cn(
                  "flex flex-col",
                  isUser ? "items-end" : "items-start"
                )}
              >
                {/* Optional Context tag on user prompt */}
                {isUser && m.contextTag && (
                  <span className="mb-1 text-[10px] text-faint flex items-center gap-1">
                    <SoftPinIcon className="h-2.5 w-2.5" />
                    <span>{m.contextTag}</span>
                  </span>
                )}

                {/* Message Bubble */}
                <div
                  className={cn(
                    "max-w-[88%] rounded-2xl p-3.5 text-xs leading-relaxed",
                    isUser
                      ? "bg-[#265dad] text-white rounded-br-xs shadow-xs font-medium"
                      : "bg-canvas/70 border border-hairline text-ink rounded-bl-xs space-y-2.5 shadow-2xs"
                  )}
                >
                  <div className="whitespace-pre-line leading-relaxed">
                    {m.content}
                  </div>

                  {/* Inline Action Buttons (e.g. "Open item >" with document icon) */}
                  {!isUser && m.actions && m.actions.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-hairline/60 flex flex-wrap gap-1.5">
                      {m.actions.map((act, actIdx) => (
                        <Link
                          key={actIdx}
                          href={act.href}
                          onClick={() => setAIDrawerOpen(false)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink transition-colors hover:bg-canvas hover:border-[#265dad]/40 hover:text-[#265dad] shadow-2xs group"
                        >
                          <SoftFileTextIcon className="h-3 w-3 text-[#265dad]" />
                          <span>{act.label}</span>
                          <SoftArrowRightIcon className="h-2.5 w-2.5 text-muted transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <span className="mt-1 px-1 text-[10px] text-faint">
                  {m.timestamp.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            );
          })}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#265dad]/10 text-[#265dad]">
                <SoftSparkleIcon className="h-3 w-3 animate-spin" />
              </div>
              <div className="flex items-center gap-1 rounded-full border border-hairline bg-canvas/70 px-3 py-1 text-[11px]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#265dad] animate-bounce" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#265dad] animate-bounce [animation-delay:0.15s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#265dad] animate-bounce [animation-delay:0.3s]" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* 4. Input & Suggestions Area */}
        <div className="border-t border-hairline bg-surface p-3 space-y-2.5 shadow-sm">
          {/* Horizontal scrollable row of suggested query chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
            {SUGGESTED_QUERIES.map((queryText, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(queryText)}
                className="shrink-0 rounded-full border border-hairline bg-canvas/80 px-3 py-1 text-[11px] font-medium text-muted transition-colors hover:border-[#265dad]/50 hover:bg-surface hover:text-ink cursor-pointer"
              >
                {queryText}
              </button>
            ))}
          </div>

          {/* Main Text Input Form */}
          <form onSubmit={handleFormSubmit} className="relative">
            <div className="flex items-center gap-2 rounded-xl border border-hairline bg-surface px-3 py-2 transition-all focus-within:border-[#265dad] focus-within:ring-2 focus-within:ring-[#265dad]/15">
              <input
                ref={inputRef}
                type="text"
                placeholder="Ask about your courses..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 bg-transparent text-xs text-ink placeholder:text-faint focus:outline-hidden"
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#265dad] text-white transition-all hover:bg-[#1e4a8a] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                aria-label="Send query"
              >
                <SoftSendIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>

          {/* Privacy Disclaimer Text (Exact baseline wording) */}
          <p className="text-center text-[11px] text-faint leading-normal px-2">
            Demo. AI turns on only if student-data privacy controls are approved.
          </p>
        </div>
      </div>
    </div>
  );
}
