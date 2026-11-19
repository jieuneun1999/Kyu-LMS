export const WHISPER_MODEL = "openai/whisper-large-v3-turbo";

export function lectureSttConfig(env: NodeJS.ProcessEnv = process.env) {
  const bounded = (name: string, fallback: number, min: number, max: number) => {
    const raw = env[name];
    if (raw === undefined) return fallback;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < min || value > max) throw new Error("Invalid " + name);
    return value;
  };
  const model = env.OPENROUTER_STT_MODEL ?? WHISPER_MODEL;
  if (model !== WHISPER_MODEL) throw new Error("Unsupported OpenRouter transcription model");
  const enabled = env.KYU_LECTURE_STT_ENABLED === "true";
  const key = typeof env.OPENROUTER_API_KEY === "string" ? env.OPENROUTER_API_KEY.trim() : "";
  return {
    enabled: enabled && key.length > 0,
    key,
    model,
    seconds: bounded("KYU_LECTURE_SESSION_SECONDS", 900, 30, 3600),
    clipSeconds: bounded("KYU_LECTURE_CLIP_SECONDS", 25, 20, 30),
    clipBytes: bounded("KYU_LECTURE_CLIP_BYTES", 1_000_000, 100_000, 2_000_000),
    budgetCents: bounded("KYU_LECTURE_SESSION_BUDGET_CENTS", 3, 1, 20),
    timeoutMs: bounded("KYU_LECTURE_STT_TIMEOUT_MS", 20000, 5000, 30000),
  };
}
