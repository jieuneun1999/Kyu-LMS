// Kyu labels Simulated Microsoft Teams as a simulation so provider receipts retain their provenance.
export const SIMULATED_PROVIDER = "simulated_lms" as const;
export const SIMULATED_LABEL = "Simulated Microsoft Teams";
export const SIMULATED_DISCLAIMER = "Simulated Microsoft Teams practice environment";
export const SIMULATED_RECEIPT_LABEL = "Simulation confirmed";

export type SimulatedState = "assigned" | "turned_in" | "returned";

export type SimulatedFeedback = { text: string; at: string };
export type SimulatedGrade = { score: number; maxPoints: number; publishedAt: string };

export function parseSimulatedGrade(value: unknown): SimulatedGrade | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { score, maxPoints, publishedAt } = value as Record<string, unknown>;
  if (typeof score !== "number" || !Number.isFinite(score) || typeof maxPoints !== "number" ||
    !Number.isInteger(maxPoints) || maxPoints < 0 || score < 0 || score > maxPoints ||
    typeof publishedAt !== "string" || !Number.isFinite(Date.parse(publishedAt))) return null;
  return { score, maxPoints, publishedAt };
}

/** What Kyu last observed for a simulated assignment. officialState is always "unknown" by schema. */
export type SimulatedObservation = {
  state: SimulatedState;
  submissionId: string | null;
  confirmedAt: string | null;
  feedback: SimulatedFeedback | null;
  grade: SimulatedGrade | null;
  verifiedAt: string | null;
};

export type SimulatedReceipt = {
  itemId: string;
  submissionId: string;
  state: SimulatedState;
  confirmed: boolean;
  fileName: string;
  sha256: string;
  late: boolean;
  submittedAt: string | null;
};

export const SIMULATED_ACCEPT = ".pdf,.docx,.pptx";
export const SIMULATED_MAX_BYTES = 10 * 1024 * 1024;

const STATES: readonly SimulatedState[] = ["assigned", "turned_in", "returned"];

export function parseObservation(value: unknown): SimulatedObservation | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (!STATES.includes(v.state as SimulatedState)) return null;
  const text = (x: unknown) => (typeof x === "string" ? x : null);
  const fb = v.feedback as Record<string, unknown> | null;
  const feedback = fb && typeof fb === "object" && typeof fb.text === "string" && typeof fb.at === "string" ? { text: fb.text, at: fb.at } : null;
  const grade = v.state === "returned" ? parseSimulatedGrade(v.grade ?? fb?.grade) : null;
  return { state: v.state as SimulatedState, submissionId: text(v.submissionId), confirmedAt: text(v.confirmedAt), feedback, grade, verifiedAt: text(v.verifiedAt) };
}

export function observationLabel(o: SimulatedObservation | null) {
  if (!o || o.state === "assigned") return "Not turned in";
  if (o.state === "returned") return o.confirmedAt ? "Returned · Simulation confirmed" : "Returned";
  return o.confirmedAt ? SIMULATED_RECEIPT_LABEL : "Turned in · awaiting confirmation";
}
