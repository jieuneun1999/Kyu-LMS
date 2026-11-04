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
  folderBackBg: string;
  folderBackBorder: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
}

export const PASTEL_SCHEMES: Record<AccentColor, PastelPalette> = {
  "campus-blue": {
    id: "campus-blue",
    label: "Campus Blue",
    dotClass: "bg-[#265dad]",
    dotHex: "#265dad",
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
    docLinePrimary: "#60A5FA",
    docLineSecondary: "#93C5FD",
    folderBackBg: "#DCEBFB",
    folderBackBorder: "#C0DAFA",
    pillBg: "bg-[#EFF6FF]",
    pillBorder: "border-[#BFDBFE]",
    pillText: "text-[#1E3A8A]",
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
    docLinePrimary: "#34D399",
    docLineSecondary: "#6EE7B7",
    folderBackBg: "#D6F1E1",
    folderBackBorder: "#AEE5C3",
    pillBg: "bg-[#ECFDF5]",
    pillBorder: "border-[#A7F3D0]",
    pillText: "text-[#064E3B]",
  },
  violet: {
    id: "violet",
    label: "Violet",
    dotClass: "bg-[#7C3AED]",
    dotHex: "#7C3AED",
    folderIconClass: "text-[#581C87] fill-[#E9D5FF]/40",
    folderIconHex: "#7C3AED",
    folderHeaderBg: "bg-[#FAF5FF]",
    folderHeaderBorder: "border-[#E9D5FF]",
    badgeBg: "bg-[#FAF5FF]",
    badgeText: "text-[#581C87]",
    accentText: "text-[#581C87]",
    tabAccentBorder: "border-b-2 border-[#7C3AED]",
    cardBorderHover: "hover:border-[#7C3AED]",
    cardTabBg: "bg-[#FAF5FF]",
    cardTabBorder: "border-[#E9D5FF]",
    cardBgHex: "#FAF5FF",
    borderHex: "#E9D5FF",
    textHex: "#581C87",
    docLinePrimary: "#A78BFA",
    docLineSecondary: "#C4B5FD",
    folderBackBg: "#EBE0FA",
    folderBackBorder: "#DAC7F7",
    pillBg: "bg-[#FAF5FF]",
    pillBorder: "border-[#E9D5FF]",
    pillText: "text-[#581C87]",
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
    docLinePrimary: "#FBBF24",
    docLineSecondary: "#FDE68A",
    folderBackBg: "#FDECCF",
    folderBackBorder: "#FCE0AC",
    pillBg: "bg-[#FEF3C7]",
    pillBorder: "border-[#FDE68A]",
    pillText: "text-[#92400E]",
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
    docLinePrimary: "#9CA3AF",
    docLineSecondary: "#D1D5DB",
    folderBackBg: "#E7EBF0",
    folderBackBorder: "#D3D9E2",
    pillBg: "bg-[#F3F4F6]",
    pillBorder: "border-[#E5E7EB]",
    pillText: "text-[#374151]",
  },
};

export function getPastelScheme(colorKey?: string): PastelPalette {
  if (colorKey && colorKey in PASTEL_SCHEMES) {
    return PASTEL_SCHEMES[colorKey as AccentColor];
  }
  return PASTEL_SCHEMES["campus-blue"];
}
