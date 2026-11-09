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
  SoftArrowRightIcon,
  SoftPinIcon,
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
    content: `Hello ${DEMO_STUDENT.firstName}! I'm Kyu, your read-only academic study assistant. I synthesize instructions, clarify grading rubrics, and track deadlines from your enrolled QCU courses and synced LMS records.\n\nHow can I assist your coursework today?`,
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
  const { courses } = useAcademicStore();

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mobileEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Helper function to handle scrolling physics
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    mobileEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Auto-scroll chat to latest message whenever messages or typing state updates
  useEffect(() => {
    if (aiDrawerOpen) {
      const timer = setTimeout(() => {
        scrollToBottom();
      }, 50);
      return () => clearTimeout(timer);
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

  const handleSendMessage = (textToSend: string) => {
    const query = textToSend.trim();
    if (!query) return;

    const userMessage: ChatMessage = {
      id: `usr-${messages.length + 1}`,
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
          "Your current Personal Progress reflects 3 tasks To Do.";
        replyActions = [
          {
            label: "Open My Work >",
            href: "/work",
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

  // Reusable Chat Contents Renderer (Shared between Desktop Hover Card and Mobile Bottom Sheet)
  const renderChatBody = (isMobileView: boolean) => (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/80 px-4 py-3 bg-canvas/60">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-text shadow-2xs">
            <SoftSparkleIcon className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-bold tracking-tight text-textPrimary flex items-center gap-1.5">
              <span>Kyu AI Assistant</span>
              <span className="rounded-full bg-today-band px-2 py-0.5 text-[9px] font-bold text-link">
                Beta
              </span>
            </h2>
            <p className="text-[10px] text-textSecondary leading-tight">
              Synthesizing Hub records · Read-only
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAIDrawerOpen(false)}
          className="rounded-lg p-1 text-textSecondary hover:bg-canvas hover:text-textPrimary transition-colors cursor-pointer"
          aria-label="Close Kyu AI"
        >
          <SoftCloseIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Pinned Context Badge */}
      {aiContext && (
        <div className="flex items-center justify-between border-b border-primary/20 bg-today-band/60 px-3.5 py-1.5 text-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <SoftPinIcon className="h-3 w-3 text-link shrink-0" />
            <span className="font-semibold text-link text-[11px] shrink-0">Context:</span>
            <span className="font-medium text-textPrimary text-[11px] truncate">
              {aiContext.title}
            </span>
          </div>
          <button
            type="button"
            onClick={handleClearContext}
            title="Clear active context"
            className="ml-2 rounded p-1 text-link hover:bg-primary/10 transition-colors cursor-pointer"
          >
            <SoftCloseIcon className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 custom-scrollbar text-xs">
        {messages.map((m) => {
          const isUser = m.role === "user";
          return (
            <div
              key={m.id}
              className={cn("flex flex-col", isUser ? "items-end" : "items-start")}
            >
              {isUser && m.contextTag && (
                <span className="mb-1 text-[10px] text-faint flex items-center gap-1">
                  <SoftPinIcon className="h-2.5 w-2.5" />
                  <span>{m.contextTag}</span>
                </span>
              )}

              <div
                className={cn(
                  "max-w-[90%] rounded-2xl p-3 text-xs leading-relaxed",
                  isUser
                    ? "bg-primary text-primary-text rounded-br-xs shadow-xs font-medium"
                    : "bg-surface border border-border text-textPrimary rounded-bl-xs space-y-2 shadow-2xs"
                )}
              >
                <div className="whitespace-pre-line leading-relaxed">{m.content}</div>

                {!isUser && m.actions && m.actions.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-border/70 flex flex-wrap gap-1.5">
                    {m.actions.map((act, actIdx) => (
                      <Link
                        key={actIdx}
                        href={act.href}
                        onClick={() => setAIDrawerOpen(false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[10px] font-semibold text-textPrimary transition-colors hover:border-primary hover:text-link shadow-2xs group"
                      >
                        <SoftFileTextIcon className="h-3 w-3 text-link" />
                        <span>{act.label}</span>
                        <SoftArrowRightIcon className="h-2.5 w-2.5 text-textSecondary transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    ))}
                  </div>
                )}

                {/* Inline Suggestions inside Greeting Message */}
                {!isUser && m.id === "m-welcome" && (
                  <div className="mt-3.5 pt-3 border-t border-border/70 space-y-2">
                    <p className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                      Suggested questions
                    </p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {SUGGESTED_QUERIES.map((queryText, qIdx) => (
                        <button
                          key={qIdx}
                          type="button"
                          onClick={() => handleSendMessage(queryText)}
                          className="text-xs border border-primary/50 text-primary bg-primary/5 hover:bg-primary hover:text-white rounded-full px-3.5 py-1.5 transition-all duration-200 cursor-pointer shadow-2xs font-medium text-left active:scale-95 flex items-center gap-1.5 group"
                        >
                          <span>{queryText}</span>
                          <SoftSparkleIcon className="h-3 w-3 opacity-60 group-hover:opacity-100 transition-opacity shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <span className="mt-1 px-1 text-[9px] text-faint">
                {m.timestamp.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          );
        })}

        {isTyping && (
          <div className="flex items-center gap-2 text-xs text-textSecondary">
            <div className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/10 text-link">
              <SoftSparkleIcon className="h-3 w-3 animate-spin" />
            </div>
            <div className="flex items-center gap-1 rounded-full border border-border bg-canvas px-2.5 py-1 text-[10px]">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" />
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:0.15s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:0.3s]" />
            </div>
          </div>
        )}

        <div ref={isMobileView ? mobileEndRef : messagesEndRef} className="h-1" />
      </div>

      {/* Input Form */}
      <div className="border-t border-border bg-surface p-3.5 space-y-2 shrink-0">
        <form onSubmit={handleFormSubmit} className="relative">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-canvas/60 px-3 py-1.5 transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
            <input
              ref={inputRef}
              type="text"
              placeholder="Ask Kyu about coursework, rubrics..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 bg-transparent text-xs text-textPrimary placeholder:text-textTertiary focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-text transition-all hover:bg-primary-hover disabled:opacity-40 disabled:pointer-events-none cursor-pointer shrink-0"
              aria-label="Send message"
            >
              <SoftSendIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>

        <p className="text-center text-[10px] text-faint leading-tight">
          Demo AI synthesizes enrolled coursework. Privacy verified.
        </p>
      </div>
    </>
  );

  return (
    <>
      {/* 1. Global Floating Action Button (FAB) for All Devices (Static footprint with tactile hover physics) */}
      <div className="fixed bottom-28 right-4 md:bottom-8 md:right-8 z-[60]">
        <button
          type="button"
          onClick={() => setAIDrawerOpen(!aiDrawerOpen)}
          className="group relative flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-full bg-primary text-primary-text shadow-lg shadow-primary/25 transition-all duration-300 ease-out hover:scale-110 hover:-translate-y-1 hover:shadow-xl active:scale-95 cursor-pointer focus:outline-hidden"
          title={aiDrawerOpen ? "Close Kyu AI" : "Ask Kyu AI Assistant"}
          aria-label={aiDrawerOpen ? "Close Kyu AI" : "Ask Kyu AI Assistant"}
        >
          {aiDrawerOpen ? (
            <SoftCloseIcon className="h-4 w-4 md:h-5 md:w-5 transition-transform duration-300 ease-out group-hover:rotate-90" />
          ) : (
            <SoftSparkleIcon className="h-4 w-4 md:h-5 md:w-5 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:rotate-12" />
          )}
        </button>

        {/* 2. Desktop Behavior: Spacious floating chatbox card anchored to the bottom right */}
        {aiDrawerOpen && (
          <div className="hidden md:flex absolute bottom-16 right-0 w-96 h-[36rem] rounded-2xl shadow-2xl bg-surface border border-border flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200">
            {renderChatBody(false)}
          </div>
        )}
      </div>

      {/* 3. Mobile Behavior: Full-screen / Large Bottom-Sheet Chat Interface */}
      {aiDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Kyu AI Assistant"
          className="md:hidden fixed inset-0 z-[59] flex flex-col justify-end bg-black/60 backdrop-blur-xs transition-opacity duration-300"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAIDrawerOpen(false);
          }}
        >
          <div className="relative w-full h-[88vh] rounded-t-3xl bg-surface border-t border-border shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-300">
            {/* Top drag handle indicator */}
            <div className="mx-auto mt-2.5 mb-1 h-1.5 w-12 rounded-full bg-border/80 shrink-0" />
            {renderChatBody(true)}
          </div>
        </div>
      )}
    </>
  );
}
