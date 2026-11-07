import type { AccentColor } from "@/stores/theme-store";

export interface PastelPalette {
  id: AccentColor;
  label: string;
  dotClass: string;
  dotHex: string;
  folderIconClass: string;
  folderIconHex: string;
  folderHeaderBg: string;
  folderHeaderBorder: string;
  badgeBg: string;
  badgeText: string;
  accentText: string;
  tabAccentBorder: string;
  cardBorderHover: string;
  cardTabBg: string;
  cardTabBorder: string;
  cardBgHex: string;
  borderHex: string;
  textHex: string;
  docLinePrimary: string;
  docLineSecondary: string;
  /* Skeuomorphic solid-fill tokens */
  folderBackBg: string;       // Darker pastel wash for back body & tab
  folderPocketBg: string;     // Lighter pastel wash for front pocket
  codeTextColor: string;      // High-contrast primary text (e.g. text-blue-950)
  pillBg: string;
  pillBorder: string;
  pillText: string;
}

export const PASTEL_SCHEMES: Record<AccentColor, PastelPalette> = {
  "campus-blue": {
    id: "campus-blue",
    label: "Campus Blue",
    dotClass: "bg-[#2563EB]",
    dotHex: "#2563EB",
    folderIconClass: "text-[#1E3A8A] fill-[#BFDBFE]/40",
    folderIconHex: "#265dad",
    folderHeaderBg: "bg-[#EFF6FF]",
    folderHeaderBorder: "border-[#BFDBFE]",
    badgeBg: "bg-[#EFF6FF]",
    badgeText: "text-[#1E3A8A]",
    accentText: "text-[#1E3A8A]",
    tabAccentBorder: "border-b-2 border-[#265dad]",
    cardBorderHover: "hover:border-[#265dad]",
    cardTabBg: "bg-[#EFF6FF]",
    cardTabBorder: "border-[#BFDBFE]",
    cardBgHex: "#EFF6FF",
    borderHex: "#BFDBFE",
    textHex: "#1E3A8A",
    docLinePrimary: "#93C5FD",
    docLineSecondary: "#BFDBFE",
    folderBackBg: "#CBE0F8",        // Solid darker pastel blue (matches PDF)
    folderPocketBg: "#EFF6FF",      // Solid lighter pastel blue front pocket
    codeTextColor: "#172554",       // Deep blue-950
    pillBg: "bg-blue-100",
    pillBorder: "border-transparent",
    pillText: "text-blue-900",
  },
  teal: {
    id: "teal",
    label: "Teal",
    dotClass: "bg-[#059669]",
    dotHex: "#059669",
    folderIconClass: "text-[#064E3B] fill-[#A7F3D0]/40",
    folderIconHex: "#059669",
    folderHeaderBg: "bg-[#ECFDF5]",
    folderHeaderBorder: "border-[#A7F3D0]",
    badgeBg: "bg-[#ECFDF5]",
    badgeText: "text-[#064E3B]",
    accentText: "text-[#064E3B]",
    tabAccentBorder: "border-b-2 border-[#059669]",
    cardBorderHover: "hover:border-[#059669]",
    cardTabBg: "bg-[#ECFDF5]",
    cardTabBorder: "border-[#A7F3D0]",
    cardBgHex: "#ECFDF5",
    borderHex: "#A7F3D0",
    textHex: "#064E3B",
    docLinePrimary: "#6EE7B7",
    docLineSecondary: "#A7F3D0",
    folderBackBg: "#BEE8D2",        // Solid darker pastel green (matches PDF)
    folderPocketBg: "#ECFDF5",      // Solid lighter pastel green front pocket
    codeTextColor: "#022c22",       // Deep emerald-950
    pillBg: "bg-emerald-100",
    pillBorder: "border-transparent",
    pillText: "text-emerald-900",
  },
  violet: {
    id: "violet",
    label: "Violet",
    dotClass: "bg-[#7C3AED]",
    dotHex: "#7C3AED",
    folderIconClass: "text-[#581C87] fill-[#E9D5FF]/40",
    folderIconHex: "#7C3AED",
    folderHeaderBg: "bg-[#F5F3FF]",
    folderHeaderBorder: "border-[#DDD6FE]",
    badgeBg: "bg-[#F5F3FF]",
    badgeText: "text-[#581C87]",
    accentText: "text-[#581C87]",
    tabAccentBorder: "border-b-2 border-[#7C3AED]",
    cardBorderHover: "hover:border-[#7C3AED]",
    cardTabBg: "bg-[#F5F3FF]",
    cardTabBorder: "border-[#DDD6FE]",
    cardBgHex: "#F5F3FF",
    borderHex: "#DDD6FE",
    textHex: "#581C87",
    docLinePrimary: "#C4B5FD",
    docLineSecondary: "#DDD6FE",
    folderBackBg: "#DDD6FA",        // Solid darker pastel purple (matches PDF)
    folderPocketBg: "#FAF5FF",      // Solid lighter pastel purple front pocket
    codeTextColor: "#3b0764",       // Deep purple-950
    pillBg: "bg-purple-100",
    pillBorder: "border-transparent",
    pillText: "text-purple-900",
  },
  clay: {
    id: "clay",
    label: "Clay",
    dotClass: "bg-[#D97706]",
    dotHex: "#D97706",
    folderIconClass: "text-[#92400E] fill-[#FDE68A]/60",
    folderIconHex: "#D97706",
    folderHeaderBg: "bg-[#FEF3C7]",
    folderHeaderBorder: "border-[#FDE68A]",
    badgeBg: "bg-[#FEF3C7]",
    badgeText: "text-[#92400E]",
    accentText: "text-[#92400E]",
    tabAccentBorder: "border-b-2 border-[#D97706]",
    cardBorderHover: "hover:border-[#D97706]",
    cardTabBg: "bg-[#FEF3C7]",
    cardTabBorder: "border-[#FDE68A]",
    cardBgHex: "#FEF3C7",
    borderHex: "#FDE68A",
    textHex: "#92400E",
    docLinePrimary: "#FCD34D",
    docLineSecondary: "#FDE68A",
    folderBackBg: "#FCE39E",        // Solid darker pastel amber
    folderPocketBg: "#FFFBEB",      // Solid lighter pastel amber front pocket
    codeTextColor: "#451a03",       // Deep amber-950
    pillBg: "bg-amber-100",
    pillBorder: "border-transparent",
    pillText: "text-amber-900",
  },
  graphite: {
    id: "graphite",
    label: "Graphite",
    dotClass: "bg-[#4B5563]",
    dotHex: "#4B5563",
    folderIconClass: "text-[#374151] fill-[#E5E7EB]/70",
    folderIconHex: "#4B5563",
    folderHeaderBg: "bg-[#F3F4F6]",
    folderHeaderBorder: "border-[#E5E7EB]",
    badgeBg: "bg-[#F3F4F6]",
    badgeText: "text-[#374151]",
    accentText: "text-[#374151]",
    tabAccentBorder: "border-b-2 border-[#4B5563]",
    cardBorderHover: "hover:border-[#4B5563]",
    cardTabBg: "bg-[#F3F4F6]",
    cardTabBorder: "border-[#E5E7EB]",
    cardBgHex: "#F3F4F6",
    borderHex: "#E5E7EB",
    textHex: "#374151",
    docLinePrimary: "#CBD5E1",
    docLineSecondary: "#E2E8F0",
    folderBackBg: "#DCE2EA",        // Solid darker pastel slate
    folderPocketBg: "#F8FAFC",      // Solid lighter pastel slate front pocket
    codeTextColor: "#020617",       // Deep slate-950
    pillBg: "bg-slate-200",
    pillBorder: "border-transparent",
    pillText: "text-slate-800",
  },
};

export function getPastelScheme(colorKey?: string): PastelPalette {
  if (colorKey && colorKey in PASTEL_SCHEMES) {
    return PASTEL_SCHEMES[colorKey as AccentColor];
  }
  return PASTEL_SCHEMES["campus-blue"];
}
