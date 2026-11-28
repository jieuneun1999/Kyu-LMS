import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isObject } from "@/features/personal-tasks/contract";
import { parseStudyTurn, STUDY_CONTEXT_ANSWER_LIMIT, STUDY_CONTEXT_TOKEN_LIMIT, type StudyTurn } from "@/features/personal-tasks/study-chat";

type Scope = { ownerId: string; courseId: string; mode: "learn" | "practice" };
export type VerifiedStudyTurn = StudyTurn & { sources: string[] };

export function validFreeformStudyQuestion(question: string) {
  return question.trim().length > 0 && question.length <= 1500;
}

// Free-form questions are opt-in for the owner-approved synthetic-material demo.
export function syntheticStudyQuestion(question: string) {
  if (process.env.KYU_AI_DEMO_FREEFORM === "true") return validFreeformStudyQuestion(question);
  try {
    const allowed: unknown = JSON.parse(process.env.KYU_AI_SYNTHETIC_QUESTIONS_JSON ?? "[]");
    return Array.isArray(allowed) && allowed.includes(question);
  } catch {
    return false;
  }
}

const signingSecret = () => {
  const secret = process.env.KYU_AI_N8N_WEBHOOK_SECRET;
  return secret && secret.trim().length >= 32 ? secret : null;
};
const signature = (payload: string, secret: string) => createHmac("sha256", secret).update("kyu-study-context:v1:").update(payload).digest();

export function signStudyContext(scope: Scope, question: string, answer: string, sources: string[]) {
  const secret = signingSecret();
  if (!secret) return undefined;
  const payload = Buffer.from(JSON.stringify({
    ...scope, question, answer: answer.slice(0, STUDY_CONTEXT_ANSWER_LIMIT), sources, expiresAt: Date.now() + 30 * 60_000,
  })).toString("base64url");
  return `${payload}.${signature(payload, secret).toString("base64url")}`;
}

export function readStudyContext(token: unknown, scope: Scope, options?: { allowFreeform?: boolean; allowModeTransition?: boolean }): VerifiedStudyTurn | null {
  const secret = signingSecret();
  if (!secret || typeof token !== "string" || token.length > STUDY_CONTEXT_TOKEN_LIMIT ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [payload, digest] = token.split(".");
  const supplied = Buffer.from(digest, "base64url");
  const expected = signature(payload, secret);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  try {
    const info: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const questionValid = typeof info === "object" && info !== null && typeof (info as Record<string, unknown>).question === "string"
      ? (options?.allowFreeform
          ? validFreeformStudyQuestion((info as Record<string, unknown>).question as string)
          : syntheticStudyQuestion((info as Record<string, unknown>).question as string))
      : false;
    if (!isObject(info) || info.ownerId !== scope.ownerId || info.courseId !== scope.courseId ||
        (info.mode !== scope.mode && !(options?.allowModeTransition && (info.mode === "learn" || info.mode === "practice"))) ||
      typeof info.expiresAt !== "number" || info.expiresAt <= Date.now() ||
      !questionValid ||
      !Array.isArray(info.sources) || !info.sources.length || info.sources.length > 5 ||
      !info.sources.every((source: unknown) => typeof source === "string" && /^[0-9a-f-]{36}:[0-9a-f]{64}$/.test(source))) return null;
    const turn = parseStudyTurn(info);
    return turn && { ...turn, sources: info.sources };
  } catch {
    return null;
  }
}
