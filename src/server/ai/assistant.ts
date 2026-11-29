import "server-only";
import { isObject, isUuid, manilaDate } from "@/features/personal-tasks/contract";
import { taskSnapshot } from "@/features/personal-tasks/client";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { GoogleConnectionError } from "@/server/integrations/google-classroom/oauth";
import {
  CLASSROOM_MATERIALS_READ_SCOPE,
  GOOGLE_DRIVE_READ_SCOPE,
} from "@/server/integrations/google-classroom/scopes";
import { courseStudyReply, STUDY_DEADLINE_MS, STUDY_QUESTION_LIMIT } from "@/features/personal-tasks/study-chat";
import type { PlanFocus } from "@/features/personal-tasks/assistant-voice";
import { isHiddenProviderItem } from "@/server/workspace-catalogue";
import { nvidiaEmbedder } from "./embeddings";
import { n8nAnswerClient } from "./n8n-answer";
import {
  checkDocumentSource,
  documentSourceAllowed,
  knowledge,
  knowledgeEnabled,
  parseDocumentSource,
  revokeGoogleAccess,
} from "./knowledge";
import { validFreeformStudyQuestion, type VerifiedStudyTurn } from "./study-context";

export type Mode = "plan" | "learn" | "practice";

export type AiStudyStatus =
  | "grounded_answer"
  | "disconnected"
  | "missing_permission"
  | "expired"
  | "no_materials"
  | "pending_indexing"
  | "unsupported"
  | "retrieval_failed"
  | "model_unavailable";

export type CourseDiagnosticsCounts = {
  indexed: number;
  queued: number;
  processing: number;
  awaitingPermission: number;
  retryableFailure: number;
  unsupported: number;
  inaccessible: number;
  superseded: number;
};

export type CourseDiagnostics = {
  connectionStatus: string;
  scopes: string[];
  courseStale: boolean;
  counts: CourseDiagnosticsCounts;
};

export type GroundedCourseMeta = {
  provider?: string;
  externalCourseId?: string;
  stale?: boolean;
};

type PlanItem = ReturnType<typeof taskSnapshot>["tasks"][number];

/** Past-due work older than this is still open, but it is named once as older work instead of leading every answer. */
const OLDER_AFTER_DAYS = 14;
const SHOWN_LIMIT = 8;
const manilaTime = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" });
const manilaDay = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", weekday: "short", month: "short", day: "numeric" });
const manilaMonthDay = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric" });
const manilaMonth = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "long" });

function addDays(date: string, days: number) {
  const day = new Date(date + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/**
 * Answers a deadline question from saved coursework, in Kyu's own words and without a model call.
 * `counts` keeps its original meaning: due covers overdue work plus the next seven days.
 */
export function planning(snapshot: Pick<ReturnType<typeof taskSnapshot>, "tasks">, courseId: string | null, now: Date, focus: PlanFocus = "week") {
  const today = manilaDate(now.toISOString());
  const tomorrow = addDays(today, 1);
  const next = addDays(today, 6);
  const olderBefore = addDays(today, -OLDER_AFTER_DAYS);
  const dayOf = (item: PlanItem) => manilaDate(item.dueAt!.toISOString());
  const pending = snapshot.tasks.filter(item => !item.stale && (item.source !== "personal" || item.personalProgress !== "done") &&
    (item.source === "google_classroom" ? item.providerCompletion !== "done" : !["submitted", "returned"].includes(item.officialStatus ?? "unknown")) &&
    !["turned_in", "returned"].includes(item.simulated?.state ?? "") && (!courseId || item.courseId === courseId));
  const due = pending.filter(item => item.dueAt && dayOf(item) <= next).sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime());
  const overdue = due.filter(item => dayOf(item) < today);
  const older = overdue.filter(item => dayOf(item) < olderBefore);
  const recent = overdue.filter(item => dayOf(item) >= olderBefore);
  const upcoming = due.filter(item => dayOf(item) >= today);
  const undated = pending.filter(item => item.source === "personal" && !item.dueAt);

  const when = (item: PlanItem) => {
    if (!item.dueAt) return "no due date";
    const day = dayOf(item);
    if (day < today) return `was due ${manilaMonthDay.format(item.dueAt)}`;
    if (day === today) return `due today at ${manilaTime.format(item.dueAt)}`;
    if (day === tomorrow) return `due tomorrow at ${manilaTime.format(item.dueAt)}`;
    return `due ${manilaDay.format(item.dueAt)} at ${manilaTime.format(item.dueAt)}`;
  };
  const label = (item: PlanItem) => item.courseName === "Personal Planning" ? "personal task" : item.courseName;
  const shown: PlanItem[] = [];
  const list = (items: PlanItem[]) => items.flatMap(item => {
    if (shown.length >= SHOWN_LIMIT) return [];
    shown.push(item);
    return [`• **${item.title}** (${label(item)}) · ${when(item)}`];
  });
  const things = (count: number) => count === 1 ? "1 thing" : `${count} things`;
  const months = (items: PlanItem[]) => [...new Set(items.map(item => manilaMonth.format(item.dueAt!)))];
  const olderNote = (items: PlanItem[]) => {
    if (!items.length) return [];
    const [first] = months(items);
    if (items.length === 1) return [`There’s also an older task still open from ${first}: **${items[0].title}**. If it’s done or no longer needed, mark it done in My Work and I’ll stop bringing it up.`];
    return [`There are also ${items.length} older items still open since ${first}. If they’re done or no longer needed, mark them done in My Work and I’ll stop bringing them up.`];
  };
  const nextUp = pending.filter(item => item.dueAt && item.dueAt.getTime() > now.getTime())
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime())[0];
  const nextAfter = (day: string) => pending.filter(item => item.dueAt && dayOf(item) > day)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime())[0];

  const parts: string[] = [];
  if (focus === "overdue") {
    if (!overdue.length) {
      parts.push("Nothing’s overdue. You’re right on track! 🎉");
      if (nextUp) parts.push(`Next up is **${nextUp.title}** (${label(nextUp)}), ${when(nextUp)}.`);
    } else {
      parts.push(overdue.length === 1 ? "You have 1 thing past its deadline:" : `You have ${things(overdue.length)} past their deadlines, most recent first:`);
      parts.push(...list([...recent].reverse()), ...list([...older].reverse()));
      if (older.length) parts.push(older.length === 1
        ? `${recent.length ? "The one from" : "It’s been open since"} ${months(older)[0]}${recent.length ? " is pretty old" : ""}. If it’s done or no longer needed, mark it done in My Work and I’ll stop bringing it up.`
        : `${older.length} of these have been open since ${months(older)[0]}. If they’re done or no longer needed, mark them done in My Work and I’ll stop bringing them up.`);
    }
  } else if (focus === "today" || focus === "tomorrow") {
    const target = focus === "today" ? today : tomorrow;
    const onDay = upcoming.filter(item => dayOf(item) === target);
    if (onDay.length) {
      parts.push(`Here’s what’s due ${focus}:`, ...list(onDay));
    } else {
      parts.push(`Nothing due ${focus}! 🎉`);
      const later = nextAfter(target);
      if (later) parts.push(`The next deadline is **${later.title}** (${label(later)}), ${when(later)}.`);
    }
    if (recent.length) parts.push(`Heads up, ${things(recent.length)} ${recent.length === 1 ? "is" : "are"} also overdue. Ask “what’s overdue?” to see ${recent.length === 1 ? "it" : "them"}.`);
  } else {
    if (recent.length) parts.push(recent.length === 1 ? "First, 1 thing slipped past its deadline, so I’d start there:" : `First, ${things(recent.length)} slipped past their deadlines, so I’d start there:`, ...list(recent));
    if (upcoming.length) parts.push(upcoming.length === 1 ? "Here’s what’s coming up this week:" : `You’ve got ${things(upcoming.length)} coming up this week:`, ...list(upcoming));
    if (!recent.length && !upcoming.length) {
      parts.push("You’re all clear for the next seven days. Nothing’s due! 🎉");
      if (nextUp) parts.push(`The next deadline is **${nextUp.title}** (${label(nextUp)}), ${when(nextUp)}.`);
    }
    if (undated.length) parts.push(undated.length === 1 ? "You also have 1 personal task without a due date:" : `You also have ${undated.length} personal tasks without a due date:`, ...list(undated));
    parts.push(...olderNote(older));
  }
  const listed = parts.filter(part => part.startsWith("• ")).length;
  const total = focus === "overdue" ? overdue.length : focus === "week" ? recent.length + upcoming.length + undated.length : listed;
  if (total > listed) parts.push(`That’s the first ${listed}. Open My Work to see everything.`);

  return {
    counts: { due: due.length, overdue: overdue.length, undated: undated.length },
    content: parts.join("\n"),
    actions: shown.map(item => ({ label: item.title, href: `/work/${item.id}` })),
  };
}

type Citation = NonNullable<ReturnType<typeof parseDocumentSource>> & { itemId: string; snippet: string };
const sourceVersion = (passage: Citation) => `${passage.itemId}:${passage.hash}`;

const embeddingOutages = new Set(["EMBEDDING_UNAVAILABLE", "EMBEDDING_RATE_LIMIT", "EMBEDDING_AUTH", "EMBEDDING_REJECTED"]);

const retrievalFailedError = () =>
  new AcademicError(
    "RETRIEVAL_FAILED",
    "Course materials could not be retrieved right now. Try again shortly.",
    503,
    { aiStatus: "retrieval_failed" },
  );

function countValue(counts: Record<string, unknown>, key: keyof CourseDiagnosticsCounts): number {
  const value = counts[key];
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function parseCourseDiagnostics(raw: unknown): CourseDiagnostics | null {
  if (!isObject(raw) || typeof raw.connectionStatus !== "string") return null;
  const rawCounts = isObject(raw.counts) ? raw.counts : {};
  const scopes = Array.isArray(raw.scopes) ? raw.scopes.filter((s): s is string => typeof s === "string") : [];
  return {
    connectionStatus: raw.connectionStatus,
    scopes,
    courseStale: raw.courseStale === true,
    counts: {
      indexed: countValue(rawCounts, "indexed"),
      queued: countValue(rawCounts, "queued"),
      processing: countValue(rawCounts, "processing"),
      awaitingPermission: countValue(rawCounts, "awaitingPermission"),
      retryableFailure: countValue(rawCounts, "retryableFailure"),
      unsupported: countValue(rawCounts, "unsupported"),
      inaccessible: countValue(rawCounts, "inaccessible"),
      superseded: countValue(rawCounts, "superseded"),
    },
  };
}

export function totalDiagnosticsSources(counts: CourseDiagnosticsCounts): number {
  return counts.indexed + counts.queued + counts.processing + counts.awaitingPermission +
    counts.retryableFailure + counts.unsupported + counts.inaccessible + counts.superseded;
}

function missingClassroomPdfScopes(scopes: readonly string[]): string[] {
  const missing: string[] = [];
  if (!scopes.includes(CLASSROOM_MATERIALS_READ_SCOPE)) missing.push(CLASSROOM_MATERIALS_READ_SCOPE);
  if (!scopes.includes(GOOGLE_DRIVE_READ_SCOPE)) missing.push(GOOGLE_DRIVE_READ_SCOPE);
  return missing;
}

function classifyUnindexedCourse(provider: string, diagnostics: CourseDiagnostics) {
  const { counts, scopes } = diagnostics;
  if (counts.queued + counts.processing + counts.retryableFailure > 0) {
    return {
      status: "pending_indexing" as const,
      content: "This course’s materials are synced and still being indexed for study. Try again shortly.",
      actions: [] as { label: string; href: string }[],
      basis: "Course materials",
      sources: [] as string[],
      diagnostics: counts,
    };
  }
  const missingScopes = provider === "google_classroom" ? missingClassroomPdfScopes(scopes) : [];
  if (
    counts.awaitingPermission > 0 ||
    (provider === "google_classroom" && missingScopes.length > 0 && counts.unsupported === 0 && counts.inaccessible === 0)
  ) {
    throw new AcademicError(
      "MISSING_PERMISSION",
      "Kyu needs read permission for this course’s Google Drive PDFs. Reconnect Google Classroom and grant Drive read access.",
      403,
      { aiStatus: "missing_permission", details: { provider, missingScopes } },
    );
  }
  if (counts.unsupported > 0) {
    return {
      status: "unsupported" as const,
      content: "This course only has unsupported attachments (such as links, Forms, or files without a readable text layer) that Kyu cannot study yet.",
      actions: [] as { label: string; href: string }[],
      basis: "Course materials",
      sources: [] as string[],
      diagnostics: counts,
    };
  }
  return {
    status: "no_materials" as const,
    content: "This course doesn’t have any readable study materials synced yet.",
    actions: [] as { label: string; href: string }[],
    basis: "Course materials",
    sources: [] as string[],
    diagnostics: counts,
  };
}

async function retrieveCoursePassages(
  ownerId: string,
  courseId: string,
  query: string,
  counts: CourseDiagnosticsCounts,
  signal: AbortSignal,
) {
  if (counts.indexed <= 0) return [];
  let embedder: ReturnType<typeof nvidiaEmbedder>;
  try {
    embedder = nvidiaEmbedder();
  } catch {
    throw retrievalFailedError();
  }
  const embedDeadline = AbortSignal.timeout(6_000);
  const embedding = await embedder?.embed([query], "query", AbortSignal.any([signal, embedDeadline])).catch((error: unknown) => {
    signal.throwIfAborted();
    if (!embedDeadline.aborted && (!(error instanceof Error) || !embeddingOutages.has(error.message))) {
      throw retrievalFailedError();
    }
    return null;
  });
  if (embedder && embedding) {
    const result = await knowledge("retrieve", ownerId, {
      courseId, query, vector: embedding.vectors[0], model: embedder.identity, dimensions: embedder.dimensions,
    }, signal).catch((error: unknown) => {
      signal.throwIfAborted();
      if (error instanceof AcademicError && error.code === "KNOWLEDGE_UNAVAILABLE") throw retrievalFailedError();
      throw error;
    });
    if (!Array.isArray(result)) throw retrievalFailedError();
    if (result.length) return result;
  }
  const lexical = await knowledge("retrieve_lexical", ownerId, { courseId, query }, signal).catch((error: unknown) => {
    signal.throwIfAborted();
    if (error instanceof AcademicError && error.code === "KNOWLEDGE_UNAVAILABLE") throw retrievalFailedError();
    throw error;
  });
  if (!Array.isArray(lexical)) throw retrievalFailedError();
  return lexical;
}

export async function grounded(
  ownerId: string,
  mode: "learn" | "practice",
  courseId: string,
  query: string,
  signal = AbortSignal.timeout(STUDY_DEADLINE_MS),
  previous?: VerifiedStudyTurn,
  deadline = Date.now() + STUDY_DEADLINE_MS,
  courseMeta?: GroundedCourseMeta,
) {
  if (!knowledgeEnabled() || !isUuid(ownerId)) {
    throw new AcademicError("KNOWLEDGE_UNAVAILABLE", "Course knowledge is unavailable right now.", 503, {
      aiStatus: "retrieval_failed",
    });
  }
  const provider = courseMeta?.provider ?? "simulated_lms";
  if (!validFreeformStudyQuestion(query)) {
    throw new AcademicError("INVALID_INPUT", "Choose a mode and enter a question.", 400);
  }

  const rawDiagnostics = await knowledge("course_diagnostics", ownerId, { courseId }, signal).catch((error: unknown) => {
    signal.throwIfAborted();
    if (error instanceof AcademicError && error.code === "KNOWLEDGE_UNAVAILABLE") throw retrievalFailedError();
    throw retrievalFailedError();
  });
  const diagnostics = parseCourseDiagnostics(rawDiagnostics);
  if (!diagnostics || diagnostics.connectionStatus === "not_connected") {
    throw new AcademicError(
      "PROVIDER_DISCONNECTED",
      "This course’s provider is disconnected. Reconnect it to study its materials.",
      409,
      { aiStatus: "disconnected", details: { provider } },
    );
  }
  if (diagnostics.connectionStatus === "expired") {
    throw new AcademicError(
      "PROVIDER_EXPIRED",
      "Your course authorization expired. Reconnect it and try again.",
      409,
      { aiStatus: "expired", details: { provider } },
    );
  }
  if (diagnostics.connectionStatus !== "connected" && diagnostics.connectionStatus !== "read_only") {
    throw new AcademicError(
      "PROVIDER_DISCONNECTED",
      "This course’s provider is disconnected. Reconnect it to study its materials.",
      409,
      { aiStatus: "disconnected", details: { provider } },
    );
  }

  if (diagnostics.counts.indexed === 0) {
    return classifyUnindexedCourse(provider, diagnostics);
  }

  const retrievalQuery = previous ? `${query}\n${previous.question}`.slice(0, STUDY_QUESTION_LIMIT) : query;
  const result = await retrieveCoursePassages(ownerId, courseId, retrievalQuery, diagnostics.counts, signal);
  const passages: Citation[] = result.flatMap(value => {
    const source = parseDocumentSource(value);
    return source && isObject(value) && isUuid(value.itemId) &&
      !isHiddenProviderItem(ownerId, value.itemId) &&
      documentSourceAllowed(ownerId, source) &&
      typeof value.snippet === "string"
      ? [{ ...source, itemId: value.itemId, snippet: value.snippet }] : [];
  });

  const matches = Array.from(new Map(passages.map(passage => [passage.itemId, passage])).values());
  let sawExpired = false;
  let sawMissingPermission = false;
  let sawRevoked = false;
  let sawUnsupported = false;
  let sawTransientFailure = false;

  const entitlement = await Promise.all(matches.map(async passage => {
    try {
      await checkDocumentSource(ownerId, passage, signal);
      return [passage.itemId, true] as const;
    } catch (error) {
      signal.throwIfAborted();
      if ((error instanceof GoogleConnectionError || error instanceof AcademicError) && error.code === "RECONNECT_REQUIRED") {
        sawExpired = true;
      } else {
        const code = error instanceof Error ? error.message : "SOURCE_UNAVAILABLE";
        if (code === "AWAITING_PERMISSION") {
          sawMissingPermission = true;
          if (passage.provider === "google_classroom") {
            await revokeGoogleAccess(ownerId, {
              accountId: passage.accountId,
              itemId: passage.itemId,
              state: "awaiting_permission",
              failureCode: code,
            }, signal).catch(() => null);
          }
        } else if (code === "ACCESS_REQUIRED" || code === "SOURCE_CHANGED") {
          sawRevoked = true;
          if (passage.provider === "google_classroom") {
            await revokeGoogleAccess(ownerId, {
              accountId: passage.accountId,
              itemId: passage.itemId,
              state: "inaccessible",
              failureCode: code,
            }, signal).catch(() => null);
          }
        } else if (code === "UNSUPPORTED") {
          sawUnsupported = true;
          if (passage.provider === "google_classroom") {
            await revokeGoogleAccess(ownerId, {
              accountId: passage.accountId,
              itemId: passage.itemId,
              state: "unsupported",
              failureCode: code,
            }, signal).catch(() => null);
          }
        } else {
          sawTransientFailure = true;
        }
      }
      return [passage.itemId, false] as const;
    }
  }));
  signal.throwIfAborted();
  const valid = new Map(entitlement);
  const authorized = passages.filter(passage => valid.get(passage.itemId));

  if (!authorized.length) {
    if (sawExpired) {
      throw new AcademicError(
        "PROVIDER_EXPIRED",
        "Your course authorization expired. Reconnect it and try again.",
        409,
        { aiStatus: "expired", details: { provider } },
      );
    }
    if (sawMissingPermission) {
      throw new AcademicError(
        "MISSING_PERMISSION",
        "Kyu needs read permission for this course’s Google Drive PDFs. Reconnect Google Classroom and grant Drive read access.",
        403,
        { aiStatus: "missing_permission", details: { provider, missingScopes: missingClassroomPdfScopes(diagnostics.scopes) } },
      );
    }
    if (sawTransientFailure) throw retrievalFailedError();
    if (sawRevoked || sawUnsupported) {
      const refreshed = parseCourseDiagnostics(await knowledge("course_diagnostics", ownerId, { courseId }, signal).catch(() => null));
      if (refreshed && refreshed.counts.indexed === 0) {
        return classifyUnindexedCourse(provider, refreshed);
      }
      if (sawUnsupported && !sawRevoked) {
        return {
          status: "unsupported" as const,
          content: "The matching course material is not in a readable PDF format that Kyu can study.",
          actions: [],
          basis: "Course materials",
          sources: [],
        };
      }
      return {
        status: "no_materials" as const,
        content: "I couldn’t find an indexed source you can access for that question.",
        actions: [],
        basis: "Course materials",
        sources: [],
      };
    }
    if (diagnostics.counts.queued + diagnostics.counts.processing + diagnostics.counts.retryableFailure > 0) {
      return {
        status: "pending_indexing" as const,
        content: "This course’s materials are still being indexed for study, and no indexed source matched that question yet. Try again shortly.",
        actions: [],
        basis: "Course materials",
        sources: [],
        diagnostics: diagnostics.counts,
      };
    }
    return {
      status: "grounded_answer" as const,
      outcome: "insufficient" as const,
      content: "I couldn’t find an indexed source you can access for that question.",
      actions: [],
      basis: "Course materials",
      sources: [],
    };
  }

  const selected = authorized.map((p, i) => ({ source: i + 1, text: p.snippet }));
  const versions = new Set(authorized.map(sourceVersion));
  const context = previous?.sources.every(source => versions.has(source)) ? { question: previous.question, answer: previous.answer } : undefined;
  const resultAnswer = await n8nAnswerClient()({ mode, query, passages: selected, previous: context, budgetMs: deadline - Date.now() }, signal);
  if (!resultAnswer.citations.length) {
    return {
      status: "grounded_answer" as const,
      content: resultAnswer.content,
      actions: [],
      basis: "Course materials",
      sources: [],
    };
  }
  const { content, citations } = resultAnswer;
  const lesson = courseStudyReply(content);
  if (!lesson) {
    throw new AcademicError("MODEL_UNAVAILABLE", "The study model did not return an explanation. Try again shortly.", 503, {
      aiStatus: "model_unavailable",
    });
  }
  return {
    status: "grounded_answer" as const,
    content: lesson,
    actions: [],
    basis: "Indexed course materials",
    sources: [...new Set(citations.map(source => sourceVersion(authorized[source - 1])))],
  };
}
