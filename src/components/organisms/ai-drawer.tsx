"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject, type UIEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import { useStudent } from "@/components/auth/student-provider";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import { isObject, isUuid, manilaDate } from "@/features/personal-tasks/contract";
import { parseTaskIntent } from "@/features/personal-tasks/task-intent";
import { quickReply, withMeow } from "@/features/personal-tasks/assistant-voice";
import { STUDY_COOLDOWN_MS, STUDY_DEADLINE_MS, resolveStudyMode, studyActionHref, type StudyMode, type StudyModeSelection } from "@/features/personal-tasks/study-chat";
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
import type { AiStudyStatus } from "@/server/ai/assistant";

const studyGuidance = {
  disconnected: "Connect the course platform in Settings, then sync your classes.",
  expired: "Reconnect the course platform in Settings, then sync your classes.",
  missing_permission: "Allow PDF access in Settings, then sync the course again.",
  no_materials: "Kyu has no study materials for this course yet. Sync again after your instructor shares a file.",
  pending_indexing: "Kyu is preparing the course materials. Try again in a few minutes.",
  unsupported: "The saved materials can’t be used for study. Ask your instructor for a text-readable PDF.",
  retrieval_failed: "Kyu couldn’t read the course materials right now. Try again shortly.",
  model_unavailable: "The study assistant is temporarily unavailable. Try again shortly.",
} satisfies Record<Exclude<AiStudyStatus, "grounded_answer">, string>;

function studyStatusGuidance(status: unknown): string | undefined {
  return typeof status === "string" && Object.hasOwn(studyGuidance, status)
    ? studyGuidance[status as keyof typeof studyGuidance] : undefined;
}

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
  task?: TaskOffer;
  timestamp: Date;
}

/** A personal task Kyu drafted from the student's words; saved only when they press Add task. */
interface TaskOffer {
  title: string;
  dueDate: string | null;
  requestId: string;
  outcome?: { kind: "added"; itemId: string } | { kind: "declined" };
}

type SendStatus = "sending" | number;
// One assistant: Kyu reads each question to plan, explain, or quiz, and picks the class it is about.
const SELECTION: StudyModeSelection = "auto";
const SUGGESTED_QUERIES = [
  { mode: "plan", text: "What’s due in the next seven days?" },
  { mode: "learn", text: "Explain the main ideas from the course materials." },
  { mode: "practice", text: "Give me a practice question on this course." },
] satisfies { mode: StudyMode; text: string }[];

const INITIAL_MESSAGES: ChatMessage[] = [{
  id: "m-welcome",
  role: "assistant",
  content: "Hi, I’m Kyu! 👋 What do you need today?\nI can check your deadlines, explain your class materials, quiz you, or add a reminder when you say “remind me to…”.",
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
  const selection = SELECTION;
  const [messagesByContext, setMessagesByContext] = useState<Record<string, ChatMessage[]>>({});
  const contextTokensRef = useRef<Record<string, string | undefined>>({});
  const previousModesRef = useRef<Record<string, StudyMode | undefined>>({});
  // The class the server answered from, per conversation, so follow-ups stay on it.
  const resolvedCourseRef = useRef<Record<string, string | undefined>>({});
  const nextSendAt = useRef(0);
  const [sendStatus, setSendStatus] = useState<SendStatus>(0);
  const countingDown = typeof sendStatus === "number" && sendStatus > 0;
  const pinned = aiContext?.itemId ? items.find(item => item.id === aiContext.itemId)?.courseId : undefined;
  const courseContext = (aiContext?.courseId && isUuid(aiContext.courseId) ? aiContext.courseId : undefined) ??
    aiContext?.url?.match(/^\/courses\/([0-9a-f-]+)(?:\/lectures\/[^/]+)?$/i)?.[1];
  const activeCourse = (pinned && isUuid(pinned) ? pinned : "") ||
    (courseContext && isUuid(courseContext) ? courseContext : "");
  const contextKey = `${activeCourse}:${aiContext?.lectureId ?? aiContext?.itemId ?? ""}:${aiContext?.recordingId ?? ""}`;
  const messages = messagesByContext[contextKey] ?? INITIAL_MESSAGES;

  const updateMessages = useCallback(
    (targetKey: string, updater: (prev: ChatMessage[]) => ChatMessage[]) => {
      setMessagesByContext((prev) => ({
        ...prev,
        [targetKey]: updater(prev[targetKey] ?? INITIAL_MESSAGES),
      }));
    },
    []
  );

  useEffect(() => {
    if (!aiDrawerOpen) return;
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement : triggerRef.current;
    const returnFocus = () => (opener?.isConnected ? opener : triggerRef.current)?.focus({ preventScroll: true });
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[aria-haspopup="listbox"][aria-expanded="true"]')) return;
      event.stopPropagation();
      setAIDrawerOpen(false);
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

  return (
    <StudyConversation
      contextKey={contextKey}
      studentId={studentId}
      selection={selection}
      activeCourse={activeCourse}
      resolvedCourseRef={resolvedCourseRef}
      triggerRef={triggerRef}
      messages={messages}
      updateMessages={updateMessages}
      contextTokensRef={contextTokensRef}
      previousModesRef={previousModesRef}
      sendStatus={sendStatus}
      beginSend={beginSend}
      finishSend={finishSend}
    />
  );
}

function StudyConversation({
  contextKey,
  studentId,
  selection,
  activeCourse,
  resolvedCourseRef,
  triggerRef,
  messages,
  updateMessages,
  contextTokensRef,
  previousModesRef,
  sendStatus,
  beginSend,
  finishSend,
}: {
  contextKey: string;
  studentId: string;
  selection: StudyModeSelection;
  activeCourse: string;
  resolvedCourseRef: RefObject<Record<string, string | undefined>>;
  triggerRef: RefObject<HTMLButtonElement | null>;
  messages: ChatMessage[];
  updateMessages: (targetKey: string, updater: (prev: ChatMessage[]) => ChatMessage[]) => void;
  contextTokensRef: RefObject<Record<string, string | undefined>>;
  previousModesRef: RefObject<Record<string, StudyMode | undefined>>;
  sendStatus: SendStatus;
  beginSend: () => boolean;
  finishSend: () => void;
}) {
  const { aiDrawerOpen, setAIDrawerOpen, aiContext, setAIContext } = useUIStore();
  const [failure, setFailure] = useState("");
  const sendBlocked = sendStatus !== 0;
  // The question Kyu asked "which class?" about, so the student's answer continues it instead of replacing it.
  const awaitingCourseRef = useRef<Record<string, string | undefined>>({});

  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [freshReply, setFreshReply] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [prevContextKey, setPrevContextKey] = useState(contextKey);

  if (prevContextKey !== contextKey) {
    setPrevContextKey(contextKey);
    setFailure("");
    setFreshReply(null);
  }

  useEffect(() => {
    if (!isTyping) return;
    const timer = window.setTimeout(() => setSlow(true), 7000);
    return () => { window.clearTimeout(timer); setSlow(false); };
  }, [isTyping]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mobileEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);
  const mobileSheetWrapperRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const prevDrawerOpenRef = useRef(false);
  const isAutoScrollingRef = useRef(false);
  const autoScrollTimerRef = useRef<number | null>(null);
  const lastScrollTopRef = useRef({ desktop: 0, mobile: 0 });

  useEffect(() => {
    isNearBottomRef.current = true;
    lastScrollTopRef.current = { desktop: 0, mobile: 0 };
  }, [contextKey]);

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

  // Both responsive panels are mounted. Focus input on desktop; on mobile focus the dialog
  // container instead of the text input so opening the panel does not force the virtual keyboard open.
  useEffect(() => {
    if (!aiDrawerOpen) return;
    const frame = requestAnimationFrame(() => {
      if (inputRef.current?.getClientRects().length) {
        inputRef.current.focus({ preventScroll: true });
        return;
      }
      mobileSheetRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [aiDrawerOpen]);

  // Adapt mobile sheet height & bottom offset cleanly when virtual keyboard opens or in compact landscape
  useEffect(() => {
    if (!aiDrawerOpen || typeof window === "undefined") return;
    const wrapper = mobileSheetWrapperRef.current;
    const sheet = mobileSheetRef.current;
    if (!wrapper || !sheet) return;

    const syncViewport = () => {
      const vv = window.visualViewport;
      const vpHeight = vv?.height ?? window.innerHeight;
      const bottomInset = vv
        ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
        : 0;
      const isCompactOrKeyboard =
        vpHeight <= 540 || vpHeight < window.innerHeight * 0.78;

      wrapper.style.bottom = `${bottomInset}px`;
      sheet.style.setProperty("--ai-mobile-vp-height", `${vpHeight}px`);
      if (isCompactOrKeyboard) {
        sheet.style.setProperty(
          "--ai-mobile-sheet-h",
          `${Math.max(220, Math.round(vpHeight - 8))}px`
        );
      } else {
        sheet.style.removeProperty("--ai-mobile-sheet-h");
      }
    };

    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", syncViewport);
    vv?.addEventListener("scroll", syncViewport);
    window.addEventListener("resize", syncViewport);

    return () => {
      vv?.removeEventListener("resize", syncViewport);
      vv?.removeEventListener("scroll", syncViewport);
      window.removeEventListener("resize", syncViewport);
    };
  }, [aiDrawerOpen]);

  const handleSendMessage = async (textToSend: string, requested?: StudyMode) => {
    const question = textToSend.trim();
    if (!question || sendBlocked) return;
    const draft = requested ? null : parseTaskIntent(question);
    if (draft) {
      isNearBottomRef.current = true;
      setFailure("");
      setInput("");
      const replyId = crypto.randomUUID();
      setFreshReply(replyId);
      updateMessages(contextKey, old => [...old.slice(-10),
        { id: crypto.randomUUID(), role: "user", content: question, timestamp: new Date() },
        { id: replyId, role: "assistant", content: draft.title ? "Here’s the task. Check it, then add it to your tasks." : "What should the task say? Type it below, then add it to your tasks.", task: { ...draft, requestId: crypto.randomUUID() }, timestamp: new Date() },
      ]);
      return;
    }
    const local = requested ? null : quickReply(question);
    if (local) {
      // Small talk and guardrails are answered here, so they cost no model call and no cooldown.
      isNearBottomRef.current = true;
      setFailure("");
      setInput("");
      const replyId = crypto.randomUUID();
      setFreshReply(replyId);
      updateMessages(contextKey, old => [...old.slice(-10),
        { id: crypto.randomUUID(), role: "user", content: question, timestamp: new Date() },
        { id: replyId, role: "assistant", content: local.kind === "chat" ? withMeow(local.content, replyId) : local.content, timestamp: new Date() },
      ]);
      return;
    }
    const mode = resolveStudyMode(question, requested ?? selection, previousModesRef.current[contextKey]);
    if (!beginSend()) return;
    const targetKey = contextKey;
    isNearBottomRef.current = true;
    setFailure("");
    setInput("");
    setIsTyping(true);
    const messageId = crypto.randomUUID();
    updateMessages(targetKey, old => [...old.slice(-11), {
      id: messageId, role: "user", content: question, timestamp: new Date(),
    }]);
    try {
      const awaiting = awaitingCourseRef.current[targetKey];
      const asked = awaiting ? `${awaiting.slice(0, 1200)}
(${question.slice(0, 280)})` : question;
      const response = await workspaceApi(studentId, "/api/ai/chat", "POST", {
        mode, question: asked, courseId: activeCourse || null,
        lastCourseId: activeCourse ? undefined : resolvedCourseRef.current[contextKey] ?? null, lectureId: mode !== "plan" && aiContext?.courseId === activeCourse ? aiContext?.lectureId : undefined,
        recordingId: mode !== "plan" && aiContext?.courseId === activeCourse && aiContext?.lectureId ? aiContext?.recordingId : undefined, contextToken: mode === "plan" ? undefined : contextTokensRef.current[targetKey],
      }, STUDY_DEADLINE_MS + 2000);
      if (!isObject(response) || typeof response.content !== "string" || !Array.isArray(response.actions)) {
        throw new Error("Kyu couldn’t read that response. Try again.");
      }
      const actions: ActionButton[] = response.actions.flatMap((link: unknown) => isObject(link) &&
        typeof link.label === "string" && typeof link.href === "string" &&
        (/^\/work\/[0-9a-f-]+$/.test(link.href) || /^\/api\/ai\/citations\/[0-9a-f-]+(?:#page=[1-9]\d{0,2})?$/.test(link.href) || /^\/courses\/[0-9a-f-]+\/lectures\/[0-9a-f-]+#segment-[1-9]\d{0,2}$/.test(link.href))
        ? [{ label: link.label, href: link.href }] : []);
      const guidance = studyStatusGuidance(response.status);
      const answer = response.outcome === "insufficient" && !response.content.trim()
        ? "I couldn’t find enough in this class’s materials to answer that. Try naming the topic or lesson."
        : response.content;
      const replyId = crypto.randomUUID();
      const content = guidance ?? (response.outcome === "clarify" ? answer : withMeow(answer, replyId));
      previousModesRef.current[targetKey] = mode;
      if (mode !== "plan") {
        if (typeof response.courseId === "string" && isUuid(response.courseId)) resolvedCourseRef.current[targetKey] = response.courseId;
        if (typeof response.contextToken === "string") contextTokensRef.current[targetKey] = response.contextToken;
      }
      awaitingCourseRef.current[targetKey] = response.outcome === "clarify" ? awaiting ?? question : undefined;
      setFreshReply(replyId);
      updateMessages(targetKey, old => [...old.slice(-11), { id: replyId, role: "assistant", content, actions, timestamp: new Date() }]);
    } catch (error) {
      updateMessages(targetKey, old => old.filter(message => message.id !== messageId));
      setFailure(error instanceof TaskApiError ? studyStatusGuidance(error.status) ?? error.message
        : error instanceof Error && error.name === "Error" ? error.message : "Kyu couldn’t answer. Try again.");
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

  // Reusable Chat Contents Renderer (Shared between Desktop Hover Card and Mobile Bottom Panel)
  const renderChatBody = (isMobileView: boolean) => (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/80 px-4 py-3 bg-canvas/70 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-kyu-gold-soft">
            {/* Both poses stay mounted so the avatar crossfades instead of popping while Kyu works. */}
            <KyuMascot pose="wave" size={36} priority className={cn("absolute bottom-0 left-0 translate-y-[3px] transition-opacity duration-200", isTyping && "opacity-0")} />
            <KyuMascot pose="laptop" size={36} priority className={cn("absolute bottom-0 left-0 translate-y-[3px] transition-opacity duration-200", !isTyping && "opacity-0")} />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold tracking-tight text-textPrimary flex items-center gap-1.5">
              <span className="truncate">Kyu AI Assistant</span>
              <span className="shrink-0 rounded-full bg-today-band px-2 py-0.5 text-[9px] font-bold text-link">
                Beta
              </span>
            </h2>
            <p className="text-[10px] text-textSecondary leading-tight">
              {isTyping ? "Kyu is on it…" : "Study help and tasks"}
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
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3 custom-scrollbar text-xs"
      >
        {messages.map((m) => {
          const isUser = m.role === "user";
          return (
            <div
              key={m.id}
              className={cn("flex flex-col min-w-0", isUser ? "items-end" : "items-start")}
            >
              {m.id === "m-welcome" && <KyuMascot pose="wave" size={60} className="kyu-hop -mb-1.5 ml-3" />}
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

                {!isUser && m.task && (
                  <TaskOfferCard
                    offer={m.task}
                    onOutcome={outcome => updateMessages(contextKey, old => old.map(message =>
                      message.id === m.id && message.task ? { ...message, task: { ...message.task, outcome } } : message))}
                    onOpen={() => setAIDrawerOpen(false)}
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
                      {SUGGESTED_QUERIES.map(query => (
                        <button
                          key={query.mode}
                          type="button"
                          disabled={sendBlocked}
                          onClick={() => handleSendMessage(query.text, query.mode)}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-canvas/70 px-3 py-1.5 text-xs font-medium text-textPrimary hover:border-primary/60 hover:bg-today-band hover:text-link transition-all whitespace-normal text-left enabled:cursor-pointer disabled:opacity-50 disabled:pointer-events-none group"
                        >
                          <span className="min-w-0">{query.text}</span>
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
              className="flex-1 bg-transparent text-base md:text-xs text-textPrimary placeholder:text-textTertiary focus:outline-hidden"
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
          Kyu uses saved deadlines and the course materials you can access.
        </p>
      </div>
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
      {/* 1. Global Floating Action Button (FAB) for Desktop (Static footprint with tactile hover physics) */}
      <div className="fixed bottom-8 right-8 z-[60] hidden md:block">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setAIDrawerOpen(!aiDrawerOpen)}
          aria-hidden={aiDrawerOpen}
          tabIndex={aiDrawerOpen ? -1 : 0}
          className={cn(
            "group relative flex h-14 w-14 md:h-[76px] md:w-[76px] items-end justify-center rounded-2xl bg-transparent transition-all duration-200 ease-out hover:scale-105 hover:-translate-y-1 active:scale-95 cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:hover:scale-100 motion-reduce:hover:translate-y-0",
            aiDrawerOpen && "opacity-0 scale-90 pointer-events-none"
          )}
          title="Ask Kyu AI Assistant"
          aria-label="Ask Kyu AI Assistant"
          aria-expanded={aiDrawerOpen}
        >
          {/* No frame: the sticker is the button, with a soft shadow so it lifts off any background. */}
          <KyuMascot pose="wave" size={76} priority className="h-auto w-full drop-shadow-[0_8px_14px_rgba(20,27,46,0.22)] transition-transform duration-300 ease-out group-hover:-rotate-3 motion-reduce:transition-none" />
        </button>
      </div>

      {/* 2. Desktop Behavior: Floating chatbox card anchored to the bottom right */}
      <AnimatePresence>
        {aiDrawerOpen && (
          <motion.div
            key="ai-desktop-panel"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
            }}
            exit={{
              opacity: 0,
              y: 10,
              scale: 0.97,
              transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
            }}
            className="hidden md:flex fixed bottom-5 right-5 z-[60] w-[380px] max-w-[calc(100vw-2rem)] h-[min(560px,calc(100dvh-7rem))] max-h-[min(560px,calc(100dvh-7rem))] rounded-2xl shadow-2xl bg-surface border border-border flex-col overflow-hidden"
          >
            {renderChatBody(false)}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Mobile Behavior: Backdrop + Bottom-Anchored Slide-Up Panel */}
      <AnimatePresence>
        {aiDrawerOpen && (
          <motion.div
            key="ai-mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
            }}
            exit={{
              opacity: 0,
              transition: { duration: 0.18, ease: [0.4, 0, 1, 1] },
            }}
            onClick={() => setAIDrawerOpen(false)}
            aria-hidden="true"
            className="md:hidden fixed inset-0 z-[59] bg-black/35"
          />
        )}
      </AnimatePresence>

      <div
        ref={mobileSheetWrapperRef}
        className="md:hidden fixed inset-x-0 bottom-0 z-[60] flex items-end overflow-hidden pointer-events-none"
      >
        <AnimatePresence>
          {aiDrawerOpen && (
            <motion.div
              ref={mobileSheetRef}
              key="ai-mobile-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Kyu AI Assistant"
              tabIndex={-1}
              style={{
                transformOrigin: "bottom center",
                height: "var(--ai-mobile-sheet-h, min(82dvh, calc(100dvh - 0.5rem)))",
                maxHeight: "calc(var(--ai-mobile-vp-height, 100dvh) - 0.5rem)",
              }}
              initial={{ y: "100%", opacity: 0 }}
              animate={{
                y: 0,
                opacity: 1,
                transition: { duration: 0.27, ease: [0.22, 1, 0.36, 1] },
              }}
              exit={{
                y: "100%",
                opacity: 0,
                transition: { duration: 0.2, ease: [0.4, 0, 1, 1] },
              }}
              onKeyDown={event => {
                if (event.key !== "Tab") return;
                const controls = [
                  ...event.currentTarget.querySelectorAll<HTMLElement>(
                    'button:not(:disabled):not([tabindex="-1"]), input:not(:disabled), select:not(:disabled), a[href]'
                  ),
                ].filter(
                  control =>
                    control.getClientRects().length > 0 &&
                    window.getComputedStyle(control).visibility !== "hidden"
                );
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
              className="pointer-events-auto w-full flex flex-col overflow-hidden bg-surface border-t border-border shadow-[0_-10px_30px_rgba(15,23,42,0.14)] dark:shadow-[0_-12px_32px_rgba(0,0,0,0.45)] rounded-t-2xl rounded-b-none focus:outline-hidden"
            >
              {renderChatBody(true)}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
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

function TaskOfferCard({ offer, onOutcome, onOpen }: {
  offer: TaskOffer;
  onOutcome: (outcome: NonNullable<TaskOffer["outcome"]>) => void;
  onOpen: () => void;
}) {
  const saveTask = useAcademicStore(state => state.saveTask);
  const [title, setTitle] = useState(offer.title);
  const [dueDate, setDueDate] = useState(offer.dueDate ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (offer.outcome?.kind === "declined") return <p className="text-[11px] text-textSecondary">Not added.</p>;
  if (offer.outcome?.kind === "added") return (
    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/70 pt-2">
      <span className="text-[11px] font-semibold text-textPrimary">Added to your tasks.</span>
      <Link href={`/work/${offer.outcome.itemId}`} onClick={onOpen}
        className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[10px] font-semibold text-textPrimary transition-colors hover:border-primary hover:text-link">
        Open task <SoftArrowRightIcon className="h-2.5 w-2.5" />
      </Link>
    </div>
  );

  const add = async () => {
    if (saving || !title.trim()) return;
    setSaving(true);
    setError("");
    // The request id stays the same for this offer, so a retry can never create a second task.
    const item = await saveTask({ title: title.trim(), description: "", dueDate: dueDate || null, courseId: null, priority: "normal", progress: "todo" }, offer.requestId);
    setSaving(false);
    if (item) onOutcome({ kind: "added", itemId: item.id });
    else setError(useAcademicStore.getState().taskError ?? "Kyu couldn’t add the task. Try again.");
  };

  return (
    <form className="mt-2 space-y-2 border-t border-border/70 pt-2" onSubmit={event => { event.preventDefault(); void add(); }}>
      <label className="block space-y-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-textSecondary">Task</span>
        <input value={title} onChange={event => setTitle(event.target.value)} maxLength={300} disabled={saving} required autoFocus={!offer.title} placeholder="e.g. Review chapter 3"
          className="w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-xs text-textPrimary focus:border-primary focus:outline-hidden" />
      </label>
      <label className="block space-y-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-textSecondary">Due date (optional)</span>
        <input type="date" value={dueDate} min={manilaDate(new Date().toISOString())} onChange={event => setDueDate(event.target.value)} disabled={saving}
          className="w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-xs text-textPrimary focus:border-primary focus:outline-hidden" />
      </label>
      {error && <p role="alert" className="text-[11px] text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving || !title.trim()}
          className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-text transition-opacity enabled:cursor-pointer disabled:opacity-50">
          {saving ? "Adding…" : "Add task"}
        </button>
        <button type="button" disabled={saving} onClick={() => onOutcome({ kind: "declined" })}
          className="rounded-lg border border-border px-3 py-1.5 text-[11px] font-semibold text-textSecondary transition-colors hover:text-textPrimary enabled:cursor-pointer">
          Not now
        </button>
      </div>
    </form>
  );
}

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
