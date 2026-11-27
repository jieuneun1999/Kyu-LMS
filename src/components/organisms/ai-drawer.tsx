"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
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
import { KyuMascot } from "@/components/mascot/kyu-mascot";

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
      <div className="flex items-center justify-between border-b border-border/80 px-4 py-3 bg-canvas/60">
        <div className="flex items-center gap-2.5">
          <div className="relative grid h-9 w-9 shrink-0 place-items-end overflow-hidden rounded-xl bg-kyu-gold-soft">
            {/* Both poses stay mounted so the avatar crossfades instead of popping while Kyu works. */}
            <KyuMascot pose="wave" size={36} priority className={cn("absolute bottom-0 left-0 translate-y-[3px] transition-opacity duration-200", isTyping && "opacity-0")} />
            <KyuMascot pose="laptop" size={36} priority className={cn("absolute bottom-0 left-0 translate-y-[3px] transition-opacity duration-200", !isTyping && "opacity-0")} />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-bold tracking-tight text-textPrimary flex items-center gap-1.5">
              <span>Kyu AI Assistant</span>
              <span className="rounded-full bg-today-band px-2 py-0.5 text-[9px] font-bold text-link">
                Beta
              </span>
            </h2>
            <p className="text-[10px] text-textSecondary leading-tight">
              {isTyping ? "Kyu is on it…" : "Read-only study help"}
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

      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3.5 py-2">
        <div className="flex items-center gap-1" aria-label="Study mode" role="group">
          {MODES.map(option => (
            <button key={option} type="button" aria-pressed={mode === option} disabled={isTyping}
              className={cn("rounded-md px-2 py-1.5 text-xs font-medium capitalize", mode === option ? "bg-today-band text-link" : "text-textSecondary")}
              onClick={() => setMode(option)}>
              {option}
            </button>
          ))}
        </div>
        <select aria-label="Course context" value={activeCourse} disabled={isTyping}
          className="min-w-0 flex-1 rounded-md border border-border bg-canvas px-2 py-1.5 text-xs text-textPrimary"
          onChange={event => { setCourseId(event.target.value); setAIContext(null); }}>
          <option value="">{mode === "plan" ? "All courses" : "Choose a course"}</option>
          {courses.filter(course => !course.isDemo && isUuid(course.id)).map(course => (
            <option key={course.id} value={course.id}>{course.name}</option>
          ))}
        </select>
      </div>

      {/* Pinned Context Badge */}
      {aiContext && (
        <div className="border-b border-primary/20 bg-today-band/60 px-3.5 py-1.5 text-xs">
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
      <div role="log" aria-live="polite" aria-relevant="additions" className="flex-1 overflow-y-auto p-3.5 space-y-3 custom-scrollbar text-xs">
        {messages.map((m) => {
          const isUser = m.role === "user";
          return (
            <div
              key={m.id}
              className={cn("flex flex-col", isUser ? "items-end" : "items-start")}
            >
              {m.id === "m-welcome" && <KyuMascot pose="wave" size={76} className="kyu-hop -mb-2 ml-3" />}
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
                <div className="whitespace-pre-line break-words leading-relaxed">{!isUser && m.id === freshReply ? <RevealedReply text={m.content} /> : m.content}</div>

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
                          className="text-xs border border-primary/50 text-primary bg-primary/5 enabled:hover:bg-primary enabled:hover:text-white rounded-full px-3.5 py-1.5 transition-all duration-200 enabled:cursor-pointer disabled:opacity-50 shadow-2xs font-medium text-left enabled:active:scale-95 flex items-center gap-1.5 group"
                        >
                          <span>{queryText}</span>
                          <SoftSparkleIcon className="h-3 w-3 opacity-60 group-hover:opacity-100 transition-opacity shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <span className="mt-1 px-1 text-[11px] text-textTertiary">
                {m.timestamp.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          );
        })}

        {isTyping && (
          <div className="flex items-start gap-2" role="status">
            <KyuMascot pose="thinking" size={40} className="kyu-ponder -mt-1.5 shrink-0" />
            <div className="w-[70%] space-y-2 rounded-2xl rounded-bl-xs border border-border bg-surface p-3 shadow-2xs">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-textSecondary">
                {slow ? "Still working on it" : "Kyu is thinking"}
                <span aria-hidden="true" className="kyu-dots flex gap-0.5"><i /><i /><i /></span>
              </p>
              <span aria-hidden="true" className="kyu-shimmer block h-2 w-[92%] rounded-full" />
              <span aria-hidden="true" className="kyu-shimmer block h-2 w-[68%] rounded-full" />
            </div>
          </div>
        )}

        <div ref={isMobileView ? mobileEndRef : messagesEndRef} className="h-1" />
      </div>

      {/* Input Form */}
      <div className="border-t border-border bg-surface p-3.5 space-y-2 shrink-0">
        {failure && <p role="alert" className="text-xs text-textPrimary">{failure}</p>}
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
          className="group relative flex h-10 w-10 md:h-14 md:w-14 items-center justify-center rounded-full bg-primary text-primary-text shadow-lg shadow-primary/25 transition-all duration-300 ease-out hover:scale-110 hover:-translate-y-1 hover:shadow-xl active:scale-95 cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:hover:scale-100 motion-reduce:hover:translate-y-0"
          title={aiDrawerOpen ? "Close Kyu AI" : "Ask Kyu AI Assistant"}
          aria-label={aiDrawerOpen ? "Close Kyu AI" : "Ask Kyu AI Assistant"}
          aria-expanded={aiDrawerOpen}
        >
          {aiDrawerOpen ? (
            <SoftCloseIcon className="h-4 w-4 md:h-5 md:w-5 transition-transform duration-300 ease-out group-hover:rotate-90" />
          ) : (
            <span className="absolute inset-0 flex items-end justify-center overflow-hidden rounded-full bg-kyu-gold-soft ring-2 ring-primary">
              <KyuMascot pose="idle" size={54} priority className="translate-y-[6px] transition-transform duration-300 ease-out group-hover:translate-y-[2px] motion-reduce:transition-none" />
            </span>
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

// The answer arrives whole; revealing it word by word only paces reading. Words are in the DOM from the first frame.
function RevealedReply({ text }: { text: string }) {
  const parts = text.split(/(\s+)/);
  const step = Math.min(22, 1100 / Math.max(1, parts.length / 2));
  let index = 0;
  return <>{parts.map((part, key) => part.trim()
    ? <span key={key} className="kyu-word" style={{ animationDelay: Math.round(index++ * step) + "ms" }}>{part}</span>
    : part)}</>;
}
