import { cn } from "@/lib/utils";
import { SourceBrandBadge } from "./brand-icons";
import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";

type ProviderType = "google_classroom" | "microsoft_teams" | "simulated_lms" | "personal" | "imported";

interface ProviderBadgeProps {
  provider: ProviderType;
  withIcon?: boolean;
  className?: string;
}

const PROVIDER_LABELS: Record<ProviderType, string> = {
  google_classroom: "Google Classroom",
  microsoft_teams: "Microsoft Teams",
  simulated_lms: SIMULATED_LABEL,
  personal: "Personal task",
  imported: "Imported",
};

export function ProviderBadge({ provider, withIcon = false, className }: ProviderBadgeProps) {
  if (withIcon) {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-xs text-muted font-normal", className)}>
        <SourceBrandBadge source={provider} size="xs" className="w-4 h-4 p-0.5 rounded-sm" />
        <span>{PROVIDER_LABELS[provider]}</span>
      </span>
    );
  }

  return (
    <span className={cn("text-xs text-muted font-normal", className)}>
      {PROVIDER_LABELS[provider]}
    </span>
  );
}
