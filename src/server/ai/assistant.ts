import "server-only";
import { isObject, isUuid, manilaDate } from "@/features/personal-tasks/contract";
import { taskSnapshot } from "@/features/personal-tasks/client";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { STUDY_DEADLINE_MS, STUDY_QUESTION_LIMIT } from "@/features/personal-tasks/study-chat";
import { nvidiaEmbedder } from "./embeddings";
import { n8nAnswerClient } from "./n8n-answer";
import { fetchCourseBridgeDocument, knowledge, knowledgeEnabled, syntheticFile, syntheticOwner } from "./knowledge";
import { syntheticStudyQuestion, type VerifiedStudyTurn } from "./study-context";

export type Mode = "plan" | "learn" | "practice";
type Link = { label: string; href: string };

export function planning(snapshot: ReturnType<typeof taskSnapshot>, courseId: string | null, now: Date) {
  const today = manilaDate(now.toISOString());
  const next = manilaDate(new Date(now.getTime() + 6 * 86_400_000).toISOString());
  const pending = snapshot.tasks.filter(item => !item.stale && (item.source !== "personal" || item.personalProgress !== "done") &&
    !["submitted", "returned"].includes(item.officialStatus ?? "unknown") &&
    !["turned_in", "returned"].includes(item.simulated?.state ?? "") && (!courseId || item.courseId === courseId));
  const due = pending.filter(item => item.dueAt && manilaDate(item.dueAt.toISOString()) <= next)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime());
  const overdue = due.filter(item => manilaDate(item.dueAt!.toISOString()) < today).length;
  const undated = pending.filter(item => item.source === "personal" && !item.dueAt);
  const shown = [...due, ...undated].slice(0, 8);
  const formatter = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const lines = shown.map(item => `• ${item.title} (${item.courseName}) · ${item.dueAt ? formatter.format(item.dueAt) : "No due date"}`);
  return {
    content: [
      due.length ? `${due.length - overdue} outstanding with deadlines in the next seven days, ${overdue} overdue. Times are in Manila.`
        : "No outstanding deadlines in the next seven days for this view.",
      undated.length ? `Unfinished personal tasks without a due date: ${undated.length}.` : "",
      ...lines, due.length + undated.length > shown.length ? `Showing the first ${shown.length} items.` : "",
    ].filter(Boolean).join("\n"),
    actions: shown.map(item => ({ label: item.title, href: `/work/${item.id}` })),
    basis: "Saved coursework and personal tasks",
  };
}

type Citation = { itemId: string; title: string; snippet: string; hash: string; mimeType: string; accountId: string; materialId: string; location: Record<string, unknown> };
const sourceVersion = (passage: Citation) => `${passage.itemId}:${passage.hash}`;

export async function grounded(ownerId: string, mode: "learn" | "practice", courseId: string, query: string,
  signal = AbortSignal.timeout(STUDY_DEADLINE_MS), previous?: VerifiedStudyTurn, deadline = Date.now() + STUDY_DEADLINE_MS) {
  const embedder = nvidiaEmbedder();
  if (!knowledgeEnabled() || !embedder || !syntheticOwner(ownerId)) throw new AcademicError("KNOWLEDGE_UNAVAILABLE", "Course knowledge is unavailable right now.");
  if (!syntheticStudyQuestion(query)) throw new AcademicError("SYNTHETIC_QUESTION_REQUIRED", "Learn and Practice use approved sample questions during the pilot.", 400);
  const retrievalQuery = previous ? `${query}\n${previous.question}`.slice(0, STUDY_QUESTION_LIMIT) : query;
  const { vectors: [vector] } = await embedder.embed([retrievalQuery], "query", signal);
  const result = await knowledge("retrieve", ownerId, { courseId, query: retrievalQuery, vector, model: embedder.identity, dimensions: embedder.dimensions }, signal);
  if (!Array.isArray(result)) throw new AcademicError("KNOWLEDGE_UNAVAILABLE", "Course knowledge is unavailable right now.");
  const passages: Citation[] = result.flatMap(v => isObject(v) && v.provider === "simulated_lms" && isUuid(v.itemId) &&
    isUuid(v.accountId) && isUuid(v.materialId) && typeof v.hash === "string" && typeof v.mimeType === "string" &&
    syntheticFile(v.hash) && typeof v.title === "string" && typeof v.snippet === "string" && isObject(v.location)
      ? [{ itemId: v.itemId, accountId: v.accountId, materialId: v.materialId, hash: v.hash, mimeType: v.mimeType,
          title: v.title, snippet: v.snippet, location: v.location }] : []);

  const matches = Array.from(new Map(passages.map(passage => [passage.materialId, passage])).values());
  const entitlement = await Promise.all(matches.map(async passage => [passage.materialId,
    await fetchCourseBridgeDocument(ownerId, passage.accountId, passage.materialId, passage.hash, passage.mimeType, signal).then(() => true, () => false)] as const));
  signal.throwIfAborted();
  const valid = new Map(entitlement);
  const authorized = passages.filter(passage => valid.get(passage.materialId));
  if (!authorized.length) return { content: "I couldn’t find an indexed source you can access for that question.", actions: [], basis: "Course materials", sources: [] };
  const actions: Link[] = authorized.map(p => ({ label: `${p.title}${typeof p.location.pageEnd === "number" && p.location.pageEnd !== p.location.page ? ` · pages ${p.location.page}–${p.location.pageEnd}` :
    typeof p.location.page === "number" ? ` · page ${p.location.page}` :
    typeof p.location.slide === "number" ? ` · slide ${p.location.slide}` :
    typeof p.location.section === "string" ? ` · ${p.location.section}` : ""}`,
    href: `/api/ai/citations/${p.itemId}${p.mimeType === "application/pdf" && typeof p.location.page === "number" &&
      Number.isInteger(p.location.page) && p.location.page > 0 && p.location.page <= 100 ? `#page=${p.location.page}` : ""}` }));
  const selected = authorized.map((p, i) => ({ source: i + 1, text: p.snippet }));
  const versions = new Set(authorized.map(sourceVersion));
  const context = previous?.sources.every(source => versions.has(source)) ? { question: previous.question, answer: previous.answer } : undefined;
  const resultAnswer = await n8nAnswerClient()({ mode, query, passages: selected, previous: context, budgetMs: deadline - Date.now() }, signal);
  if (!resultAnswer.citations.length) return { content: resultAnswer.content, actions: [], basis: "Course materials", sources: [] };
  const { content, citations } = resultAnswer;
  return { content, actions: citations.map(source => ({ ...actions[source - 1], label: `[${source}] ${actions[source - 1].label}` })),
    basis: "Indexed course materials", sources: [...new Set(citations.map(source => sourceVersion(authorized[source - 1])))] };
}
