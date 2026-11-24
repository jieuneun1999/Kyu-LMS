"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject, type UIEvent } from "react";
import Link from "next/link";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import { useStudent } from "@/components/auth/student-provider";
import { workspaceApi } from "@/features/personal-tasks/client";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { STUDY_COOLDOWN_MS, STUDY_DEADLINE_MS, studyActionHref } from "@/features/personal-tasks/study-chat";
import {
  SoftSparkleIcon,
  SoftCloseIcon,
  SoftSendIcon,
  SoftFileTextIcon,
  SoftArrowRightIcon,
  SoftPinIcon,
} from "@/components/atoms";
import { cn } from "@/lib/utils";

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

type Mode = "plan" | "learn" | "practice";
type SendStatus = "sending" | number;
const MODES = ["plan", "learn", "practice"] as const;
const SUGGESTED_QUERIES: Record<Mode, string[]> = {
  plan: ["What’s due in the next seven days?"],
  learn: ["Explain the main ideas from the course materials."],
  practice: ["Give me a practice question on this course."],
};

const INITIAL_MESSAGES: ChatMessage[] = [{
  id: "m-welcome",
  role: "assistant",
  content: "Check deadlines, learn from course materials, or practice a concept.",
  timestamp: new Date(),
}];

export function AIDrawer() {
  const student = useStudent();
  return <StudentAIDrawer key={student.id} studentId={student.id} />;
}

function StudentAIDrawer({ studentId }: { studentId: string }) {
  const { aiContext, aiDrawerOpen, setAIDrawerOpen } = useUIStore();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { items } = useAcademicStore();
  const [mode, setMode] = useState<Mode>("plan");
  const [courseId, setCourseId] = useState("");
  const nextSendAt = useRef(0);
  const [sendStatus, setSendStatus] = useState<SendStatus>(0);
  const countingDown = typeof sendStatus === "number" && sendStatus > 0;
  const pinned = aiContext?.itemId ? items.find(item => item.id === aiContext.itemId)?.courseId : undefined;
  const courseContext = (aiContext?.courseId && isUuid(aiContext.courseId) ? aiContext.courseId : undefined) ??
    aiContext?.url?.match(/^\/courses\/([0-9a-f-]+)(?:\/lectures\/[^/]+)?$/i)?.[1];
  const activeCourse = (pinned && isUuid(pinned) ? pinned : "") ||
    (courseContext && isUuid(courseContext) ? courseContext : "") || courseId;

  useEffect(() => {
    if (!aiDrawerOpen) return;
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement : triggerRef.current;
    // A course or mode switch can remount the conversation and its floating button.
    const returnFocus = () => (opener?.isConnected ? opener : triggerRef.current)?.focus({ preventScroll: true });
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAIDrawerOpen(false);
    };
    window.addEventListener("keydown", dismiss);
    return () => {
      window.removeEventListener("keydown", dismiss);
      returnFocus();
    };
  }, [aiDrawerOpen, setAIDrawerOpen]);

  useEffect(() => {
    if (!countingDown) return;
    const timer = window.setInterval(() => {
      setSendStatus(status => status === "sending" ? status : Math.max(0, Math.ceil((nextSendAt.current - performance.now()) / 1000)));
    }, 100);
    return () => window.clearInterval(timer);
  }, [countingDown]);

  const beginSend = () => {
    if (performance.now() < nextSendAt.current) return false;
    nextSendAt.current = Infinity;
    setSendStatus("sending");
    return true;
  };

  const finishSend = () => {
    nextSendAt.current = performance.now() + STUDY_COOLDOWN_MS;
    setSendStatus(Math.ceil(STUDY_COOLDOWN_MS / 1000));
  };

  return <StudyConversation key={`${mode}:${activeCourse}:${aiContext?.lectureId ?? aiContext?.itemId ?? ""}:${aiContext?.recordingId ?? ""}`}
    studentId={studentId} mode={mode} activeCourse={activeCourse} setMode={setMode} setCourseId={setCourseId} triggerRef={triggerRef}
    sendStatus={sendStatus} beginSend={beginSend} finishSend={finishSend} />;
}

function StudyConversation({ studentId, mode, activeCourse, setMode, setCourseId, triggerRef, sendStatus, beginSend, finishSend }: {
  studentId: string; mode: Mode; activeCourse: string; setMode: (mode: Mode) => void; setCourseId: (id: string) => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  sendStatus: SendStatus; beginSend: () => boolean; finishSend: () => void;
}) {
  const { aiDrawerOpen, setAIDrawerOpen, aiContext, setAIContext } = useUIStore();
  const { courses } = useAcademicStore();
  const [failure, setFailure] = useState("");
  const contextToken = useRef<string | undefined>(undefined);
  const sendBlocked = sendStatus !== 0;

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [freshReply, setFreshReply] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!isTyping) return;
    const timer = window.setTimeout(() => setSlow(true), 7000);
    return () => { window.clearTimeout(timer); setSlow(false); };
  }, [isTyping]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mobileEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const isNearBottomRef = useRef(true);
  const prevDrawerOpenRef = useRef(false);
  const isAutoScrollingRef = useRef(false);
  const autoScrollTimerRef = useRef<number | null>(null);
  const lastScrollTopRef = useRef({ desktop: 0, mobile: 0 });

  useEffect(() => {
    return () => {
      if (autoScrollTimerRef.current !== null) {
        window.clearTimeout(autoScrollTimerRef.current);
      }
    };
  }, []);

  // Helper function to handle scrolling physics
  const scrollToBottom = () => {
    isAutoScrollingRef.current = true;
    if (autoScrollTimerRef.current !== null) {
      window.clearTimeout(autoScrollTimerRef.current);
    }
    autoScrollTimerRef.current = window.setTimeout(() => {
      isAutoScrollingRef.current = false;
      autoScrollTimerRef.current = null;
    }, 450);
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    mobileEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleMessagesScroll = (isMobileView: boolean, event: UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    if (el.clientHeight === 0) return;
    const key = isMobileView ? "mobile" : "desktop";
    const prevTop = lastScrollTopRef.current[key];
    const nextTop = el.scrollTop;
    lastScrollTopRef.current[key] = nextTop;
    if (el.scrollHeight - nextTop - el.clientHeight < 80) {
      isNearBottomRef.current = true;
      return;
    }
    if (isAutoScrollingRef.current && nextTop >= prevTop) {
      return;
    }
    isAutoScrollingRef.current = false;
    isNearBottomRef.current = false;
  };

  // Scroll on open, on user send, and on new replies/typing only while near bottom
  useEffect(() => {
    const justOpened = aiDrawerOpen && !prevDrawerOpenRef.current;
    prevDrawerOpenRef.current = aiDrawerOpen;
    if (!aiDrawerOpen) return;
    if (justOpened) {
      isNearBottomRef.current = true;
      lastScrollTopRef.current = { desktop: 0, mobile: 0 };
    }
    if (!justOpened && !isNearBottomRef.current) return;
    const timer = setTimeout(() => {
      scrollToBottom();
    }, 50);
    return () => clearTimeout(timer);
  }, [messages, isTyping, aiDrawerOpen]);

  // Both responsive panels are mounted. Focus only the visible input.
  useEffect(() => {
    if (!aiDrawerOpen) return;
    const frame = requestAnimationFrame(() => {
      const field = [inputRef.current, mobileInputRef.current].find(input => input?.getClientRects().length);
      field?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [aiDrawerOpen]);

  const handleSendMessage = async (textToSend: string) => {
    const question = textToSend.trim();
    if (!question || sendBlocked) return;
    if (mode !== "plan" && !activeCourse) {
      setFailure("Choose a course to use its materials.");
      return;
    }
    if (!beginSend()) return;
    isNearBottomRef.current = true;
    setFailure("");
    setInput("");
    setIsTyping(true);
    const messageId = crypto.randomUUID();
    setMessages(old => [...old.slice(-11), {
      id: messageId, role: "user", content: question, timestamp: new Date(),
    }]);
    try {
      const response = await workspaceApi(studentId, "/api/ai/chat", "POST", {
        mode, question, courseId: activeCourse || null, lectureId: mode !== "plan" && aiContext?.courseId === activeCourse ? aiContext?.lectureId : undefined,
        recordingId: mode !== "plan" && aiContext?.courseId === activeCourse && aiContext?.lectureId ? aiContext?.recordingId : undefined, contextToken: mode === "plan" ? undefined : contextToken.current,
      }, STUDY_DEADLINE_MS + 2000);
      if (!isObject(response) || typeof response.content !== "string" || !Array.isArray(response.actions)) {
        throw new Error("Kyu couldn’t read that response. Try again.");
      }
      const actions: ActionButton[] = response.actions.flatMap((link: unknown) => isObject(link) &&
        typeof link.label === "string" && typeof link.href === "string" &&
        (/^\/work\/[0-9a-f-]+$/.test(link.href) || /^\/api\/ai\/citations\/[0-9a-f-]+(?:#page=[1-9]\d{0,2})?$/.test(link.href) || /^\/courses\/[0-9a-f-]+\/lectures\/[0-9a-f-]+#segment-[1-9]\d{0,2}$/.test(link.href))
        ? [{ label: link.label, href: link.href }] : []);
      const content = response.content;
      contextToken.current = typeof response.contextToken === "string" ? response.contextToken : undefined;
      const replyId = crypto.randomUUID();
      setFreshReply(replyId);
      setMessages(old => [...old.slice(-11), { id: replyId, role: "assistant", content, actions, timestamp: new Date() }]);
    } catch (error) {
      setMessages(old => old.filter(message => message.id !== messageId));
      setFailure(error instanceof Error && error.name === "Error" ? error.message : "Kyu couldn’t answer. Try again.");
      setInput(draft => draft || question);
    } finally {
      finishSend();
      setIsTyping(false);
    }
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
      <div className="flex items-center justify-between border-b border-border/80 px-4 py-3 bg-canvas/70 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-text shadow-2xs">
            <SoftSparkleIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold tracking-tight text-textPrimary flex items-center gap-1.5">
              <span className="truncate">Kyu AI Assistant</span>
              <span className="shrink-0 rounded-full bg-today-band px-2 py-0.5 text-[9px] font-bold text-link">
                Beta
              </span>
            </h2>
            <p className="text-[10px] text-textSecondary leading-tight">
              Read-only study help
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAIDrawerOpen(false)}
          className="shrink-0 rounded-lg p-1.5 text-textSecondary hover:bg-hover hover:text-textPrimary transition-colors cursor-pointer"
          aria-label="Close Kyu AI"
        >
          <SoftCloseIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-canvas/40 px-3.5 py-2 shrink-0">
        <div
          className="inline-flex items-center rounded-lg bg-segment p-0.5 border border-border/60 shrink-0"
          aria-label="Study mode"
          role="group"
        >
          {MODES.map(option => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              disabled={isTyping}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs capitalize transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed",
                mode === option
                  ? "bg-surface text-textPrimary shadow-2xs font-semibold"
                  : "font-medium text-textSecondary hover:text-textPrimary"
              )}
              onClick={() => setMode(option)}
            >
              {option}
            </button>
          ))}
        </div>
        <select
          aria-label="Course context"
          value={activeCourse}
          disabled={isTyping}
          className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-textPrimary focus:border-primary focus:outline-hidden focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
          onChange={event => { setCourseId(event.target.value); setAIContext(null); }}
        >
          <option value="">{mode === "plan" ? "All courses" : "Choose a course"}</option>
          {courses.filter(course => !course.isDemo && isUuid(course.id)).map(course => (
            <option key={course.id} value={course.id}>{course.name}</option>
          ))}
        </select>
      </div>

      {/* Pinned Context Badge */}
      {aiContext && (
        <div className="border-b border-primary/20 bg-today-band/60 px-3.5 py-1.5 text-xs shrink-0">
          <div className="flex items-center justify-between">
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
              disabled={isTyping}
              title="Clear active context"
              aria-label="Clear active context"
              className="ml-2 rounded p-1 text-link hover:bg-primary/10 transition-colors cursor-pointer"
            >
              <SoftCloseIcon className="h-3 w-3" />
            </button>
          </div>
          {aiContext.sourceNote && (
            <p className="mt-1 text-[10px] text-textSecondary leading-snug">
              {aiContext.sourceNote}
            </p>
          )}
        </div>
      )}

      {/* Messages Stream */}
      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        onScroll={(event) => handleMessagesScroll(isMobileView, event)}
        className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3 custom-scrollbar text-xs"
      >
        {messages.map((m) => {
          const isUser = m.role === "user";
          return (
            <div
              key={m.id}
              className={cn("flex flex-col min-w-0", isUser ? "items-end" : "items-start")}
            >
              {isUser && m.contextTag && (
                <span className="mb-1 text-[10px] text-faint flex items-center gap-1">
                  <SoftPinIcon className="h-2.5 w-2.5" />
                  <span>{m.contextTag}</span>
                </span>
              )}

              <div
                className={cn(
                  "max-w-[90%] min-w-0 rounded-2xl p-3 text-xs leading-relaxed",
                  isUser
                    ? "bg-primary text-primary-text rounded-br-xs shadow-xs font-medium"
                    : "bg-surface border border-border text-textPrimary rounded-bl-xs space-y-2 shadow-2xs"
                )}
              >
                {isUser ? (
                  <div className="whitespace-pre-line break-words leading-relaxed">{m.content}</div>
                ) : m.id === freshReply && !hasMarkdownSyntax(m.content) ? (
                  <div className="whitespace-pre-line break-words leading-relaxed">
                    <RevealedReply text={m.content} />
                  </div>
                ) : (
                  <FormattedMessage
                    content={m.content}
                    className={m.id === freshReply ? "kyu-fade-in" : undefined}
                  />
                )}

                {!isUser && m.actions && m.actions.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-border/70 flex flex-wrap gap-1.5">
                    {m.actions.map((act, actIdx) => (
                      <Link
                        key={actIdx}
                        href={studyActionHref(act.href, isMobileView)}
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
                      {SUGGESTED_QUERIES[mode].map((queryText, qIdx) => (
                        <button
                          key={qIdx}
                          type="button"
                          disabled={sendBlocked}
                          onClick={() => handleSendMessage(queryText)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas/70 px-3 py-1.5 text-xs font-medium text-textPrimary hover:border-primary/60 hover:bg-today-band hover:text-link transition-all text-left enabled:cursor-pointer disabled:opacity-50 disabled:pointer-events-none group"
                        >
                          <span>{queryText}</span>
                          <SoftSparkleIcon className="h-3 w-3 opacity-60 group-hover:opacity-100 transition-opacity shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {m.id !== "m-welcome" && (
                <span className="mt-1 px-1 text-[11px] text-textTertiary tabular-nums">
                  {m.timestamp.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              )}
            </div>
          );
        })}

        {isTyping && (
          <div className="flex items-start gap-2" role="status">
            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary/10 text-link">
              <SoftSparkleIcon className="h-3 w-3" />
            </div>
            <div className="w-[70%] space-y-2 rounded-2xl rounded-bl-xs border border-border bg-surface p-3 shadow-2xs">
              <p className="text-[11px] font-semibold text-textSecondary">{slow ? "Still working on it…" : "Kyu is thinking…"}</p>
              <span aria-hidden="true" className="kyu-shimmer block h-2 w-[92%] rounded-full" />
              <span aria-hidden="true" className="kyu-shimmer block h-2 w-[68%] rounded-full" />
            </div>
          </div>
        )}

        <div ref={isMobileView ? mobileEndRef : messagesEndRef} className="h-1" />
      </div>

      {/* Input Form */}
      <div className="border-t border-border bg-surface px-3.5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] space-y-2 shrink-0">
        {failure && (
          <p role="alert" className="rounded-lg border border-danger-border bg-danger-bg/60 px-2.5 py-1.5 text-xs text-danger">
            {failure}
          </p>
        )}
        <div role="status" className={sendBlocked ? "text-xs text-textSecondary" : "sr-only"}>
          {sendStatus === "sending" ? "Waiting for an answer…" : sendStatus > 0 ? (
            <>
              <span className="sr-only">Sending is available when the countdown ends.</span>
              <span aria-hidden="true" className="tabular-nums">Send again in {sendStatus}s</span>
            </>
          ) : "Message sending available."}
        </div>
        <form onSubmit={handleFormSubmit} className="relative">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-canvas/60 px-3 py-1.5 transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
            <input
              ref={isMobileView ? mobileInputRef : inputRef}
              type="text"
              aria-label="Ask Kyu"
              maxLength={1500}
              placeholder="Ask Kyu about coursework, rubrics..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 bg-transparent text-xs text-textPrimary placeholder:text-textTertiary focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={!input.trim() || sendBlocked}
              className="flex h-9 w-9 md:h-7 md:w-7 items-center justify-center rounded-lg bg-primary text-primary-text transition-all hover:bg-primary-hover disabled:opacity-40 disabled:pointer-events-none cursor-pointer shrink-0"
              aria-label="Send message"
            >
              <SoftSendIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>

        <p className="text-center text-[10px] text-faint leading-tight">
          {mode === "plan" ? "Plan uses your saved coursework and personal tasks." : "Study with the sample lessons. Keep personal information out of your questions."}
        </p>
      </div>
    </>
  );

  return (
    <>
      {/* 1. Global Floating Action Button (FAB) for All Devices (Static footprint with tactile hover physics) */}
      <div className="fixed bottom-8 right-8 z-[60] hidden md:block">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setAIDrawerOpen(!aiDrawerOpen)}
          className="group relative flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-full bg-primary text-primary-text shadow-lg shadow-primary/25 transition-all duration-300 ease-out hover:scale-110 hover:-translate-y-1 hover:shadow-xl active:scale-95 cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:hover:scale-100 motion-reduce:hover:translate-y-0"
          title={aiDrawerOpen ? "Close Kyu AI" : "Ask Kyu AI Assistant"}
          aria-label={aiDrawerOpen ? "Close Kyu AI" : "Ask Kyu AI Assistant"}
          aria-expanded={aiDrawerOpen}
        >
          {aiDrawerOpen ? (
            <SoftCloseIcon className="h-4 w-4 md:h-5 md:w-5 transition-transform duration-300 ease-out group-hover:rotate-90" />
          ) : (
            <SoftSparkleIcon className="h-4 w-4 md:h-5 md:w-5 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:rotate-12" />
          )}
        </button>

        {/* 2. Desktop Behavior: Spacious floating chatbox card anchored to the bottom right */}
        {aiDrawerOpen && (
          <div className="hidden md:flex absolute bottom-16 right-0 w-96 max-w-[calc(100vw-2rem)] h-[min(36rem,calc(100dvh-7rem))] rounded-2xl shadow-2xl bg-surface border border-border flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200">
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
          onKeyDown={event => {
            if (event.key !== "Tab") return;
            const controls = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]")]
              .filter(control => control.getClientRects().length > 0);
            const first = controls[0];
            const last = controls.at(-1);
            if (event.shiftKey && event.target === first && last) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && event.target === last && first) {
              event.preventDefault();
              first.focus();
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAIDrawerOpen(false);
          }}
        >
          <div className="relative w-full h-[88dvh] max-h-[calc(100dvh-1rem)] rounded-t-3xl bg-surface border-t border-border shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-300">
            {/* Top drag handle indicator */}
            <div className="mx-auto mt-2.5 mb-1 h-1.5 w-12 rounded-full bg-border/80 shrink-0" />
            {renderChatBody(true)}
          </div>
        </div>
      )}
    </>
  );
}

type MarkdownBlock =
  | { kind: "code"; content: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; start: number; items: string[] }
  | { kind: "paragraph"; content: string };

const INLINE_TOKEN_RE = /(`[^`\n]+`|\*\*[^*\n]+(?:\*(?!\*)[^*\n]*)*\*\*)/g;
const INLINE_CODE_RE = /(`[^`\n]+`)/g;
const BULLET_LINE_RE = /^\s*(?:[-*•])\s+(.*)$/;
const ORDERED_LINE_RE = /^\s*(\d+)\.\s+(.*)$/;

function hasMarkdownSyntax(text: string): boolean {
  return (
    text.includes("```") ||
    /`[^`\n]+`/.test(text) ||
    /\*\*[^*\n]+(?:\*(?!\*)[^*\n]*)*\*\*/.test(text) ||
    /^\s*(?:[-*•]|\d+\.)\s+/m.test(text)
  );
}

function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trimStart().startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trimStart().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ kind: "code", content: codeLines.join("\n") });
      continue;
    }

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    if (BULLET_LINE_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const match = lines[i].match(BULLET_LINE_RE);
        if (!match) break;
        items.push(match[1]);
        i += 1;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }

    const orderedStart = line.match(ORDERED_LINE_RE);
    if (orderedStart) {
      const start = Number(orderedStart[1]) || 1;
      const items: string[] = [];
      while (i < lines.length) {
        const match = lines[i].match(ORDERED_LINE_RE);
        if (!match) break;
        items.push(match[2]);
        i += 1;
      }
      blocks.push({ kind: "ol", start, items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const current = lines[i];
      if (
        current.trim() === "" ||
        current.trimStart().startsWith("```") ||
        BULLET_LINE_RE.test(current) ||
        ORDERED_LINE_RE.test(current)
      ) {
        break;
      }
      paraLines.push(current);
      i += 1;
    }
    blocks.push({ kind: "paragraph", content: paraLines.join("\n") });
  }

  return blocks;
}

function renderBoldContent(text: string): ReactNode[] {
  return text.split(INLINE_CODE_RE).map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={idx} className="rounded bg-canvas px-1 py-0.5 font-mono text-[11px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function renderInline(text: string): ReactNode[] {
  return text.split(INLINE_TOKEN_RE).map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={idx} className="rounded bg-canvas px-1 py-0.5 font-mono text-[11px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-textPrimary">
          {renderBoldContent(part.slice(2, -2))}
        </strong>
      );
    }
    return part;
  });
}

/** Safely renders lightweight markdown blocks (code, lists, bold, inline code) via React nodes. */
function FormattedMessage({ content, className }: { content: string; className?: string }) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className={cn("min-w-0 space-y-2 break-words leading-relaxed", className)}>
      {blocks.map((block, idx) => {
        switch (block.kind) {
          case "code":
            return (
              <pre
                key={idx}
                className="overflow-x-auto rounded-xl border border-border/80 bg-canvas px-3 py-2 font-mono text-[11px] leading-relaxed text-textPrimary max-w-full"
              >
                <code>{block.content}</code>
              </pre>
            );
          case "ul":
            return (
              <ul key={idx} className="list-disc pl-4 space-y-1">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="break-words leading-relaxed">
                    {renderInline(item)}
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={idx} start={block.start} className="list-decimal pl-4 space-y-1">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="break-words leading-relaxed">
                    {renderInline(item)}
                  </li>
                ))}
              </ol>
            );
          case "paragraph":
            return (
              <p key={idx} className="whitespace-pre-line break-words leading-relaxed">
                {renderInline(block.content)}
              </p>
            );
          default: {
            const _exhaustive: never = block;
            return _exhaustive;
          }
        }
      })}
    </div>
  );
}

// The answer arrives whole; revealing it word by word only paces reading. Words are in the DOM from the first frame.
function RevealedReply({ text }: { text: string }) {
  const parts = text.split(/(\s+)/);
  const step = Math.min(22, 1100 / Math.max(1, parts.length / 2));
  let index = 0;
  return <>{parts.map((part, key) => part.trim()
    ? <span key={key} className="kyu-word" style={{ animationDelay: Math.round(index++ * step) + "ms" }}>{part}</span>
    : part)}</>;
}
