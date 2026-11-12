import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";

const LABELS: Record<string, string> = {
  google_classroom: "Google Classroom",
  microsoft_teams: "Microsoft Teams",
  simulated_lms: SIMULATED_LABEL,
  personal: "Personal task",
  imported: "Imported",
};

/** One place for provider names, so a simulated source can never fall through to a real vendor's name. */
export function sourceLabel(source: string | undefined, fallback = "Personal task") {
  return (source && LABELS[source]) || fallback;
}
