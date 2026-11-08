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
    label: "Baby Blue",
    dotClass: "bg-[#8088F2]",
    dotHex: "#8088F2",
    folderIconClass: "text-[#3B4065] fill-[#C8DDF8]/50",
    folderIconHex: "#3F5585",
    folderHeaderBg: "bg-[#C8DDF8] dark:bg-[#8088F2] transition-colors duration-300",
    folderHeaderBorder: "border-[#B2D1F5] dark:border-[#8088F2] transition-colors duration-300",
    badgeBg: "bg-[#C8DDF8] dark:bg-[#8088F2] transition-colors duration-300",
    badgeText: "text-[#3B4065] dark:text-[#04060C] transition-colors duration-300",
    accentText: "text-[#3B4065] dark:text-[#04060C] transition-colors duration-300",
    tabAccentBorder: "border-b-2 border-[#3F5585] dark:border-[#8088F2] transition-colors duration-300",
    cardBorderHover: "hover:border-[#3F5585] dark:hover:border-[#8088F2] transition-colors duration-300",
    cardTabBg: "bg-[#C8DDF8] dark:bg-[#8088F2] transition-colors duration-300",
    cardTabBorder: "border-[#B2D1F5] dark:border-[#8088F2] transition-colors duration-300",
    cardBgHex: "#C8DDF8",
    borderHex: "#B2D1F5",
    textHex: "#3B4065",
    docLinePrimary: "#8088F2",
    docLineSecondary: "#B2D1F5",
    folderBackBg: "#B4D0F5",        // Blueberry Sorbet Baby Blue back tab
    folderPocketBg: "#C8DDF8",      // Blueberry Sorbet Baby Blue pocket
    codeTextColor: "#3B4065",       // #3B4065 per spec
    pillBg: "bg-[#C8DDF8] dark:bg-[#8088F2] transition-colors duration-300",
    pillBorder: "border-transparent",
    pillText: "text-[#3B4065] dark:text-[#04060C] transition-colors duration-300",
  },
  teal: {
    id: "teal",
    label: "Mint",
    dotClass: "bg-[#84D2B6]",
    dotHex: "#84D2B6",
    folderIconClass: "text-[#395A4E] fill-[#CBEBDF]/50",
    folderIconHex: "#84D2B6",
    folderHeaderBg: "bg-[#CBEBDF] dark:bg-[#84D2B6] transition-colors duration-300",
    folderHeaderBorder: "border-[#B5E3D2] dark:border-[#84D2B6] transition-colors duration-300",
    badgeBg: "bg-[#CBEBDF] dark:bg-[#84D2B6] transition-colors duration-300",
    badgeText: "text-[#395A4E] dark:text-[#04060C] transition-colors duration-300",
    accentText: "text-[#395A4E] dark:text-[#04060C] transition-colors duration-300",
    tabAccentBorder: "border-b-2 border-[#395A4E] dark:border-[#84D2B6] transition-colors duration-300",
    cardBorderHover: "hover:border-[#395A4E] dark:hover:border-[#84D2B6] transition-colors duration-300",
    cardTabBg: "bg-[#CBEBDF] dark:bg-[#84D2B6] transition-colors duration-300",
    cardTabBorder: "border-[#B5E3D2] dark:border-[#84D2B6] transition-colors duration-300",
    cardBgHex: "#CBEBDF",
    borderHex: "#B5E3D2",
    textHex: "#395A4E",
    docLinePrimary: "#84D2B6",
    docLineSecondary: "#B5E3D2",
    folderBackBg: "#B5E3D2",        // Blueberry Sorbet Mint back tab
    folderPocketBg: "#CBEBDF",      // Blueberry Sorbet Mint pocket
    codeTextColor: "#395A4E",       // #395A4E per spec
    pillBg: "bg-[#CBEBDF] dark:bg-[#84D2B6] transition-colors duration-300",
    pillBorder: "border-transparent",
    pillText: "text-[#395A4E] dark:text-[#04060C] transition-colors duration-300",
  },
  violet: {
    id: "violet",
    label: "Orchid",
    dotClass: "bg-[#C79BDD]",
    dotHex: "#C79BDD",
    folderIconClass: "text-[#534150] fill-[#E5CDEE]/50",
    folderIconHex: "#C79BDD",
    folderHeaderBg: "bg-[#E5CDEE] dark:bg-[#C79BDD] transition-colors duration-300",
    folderHeaderBorder: "border-[#DCBDE6] dark:border-[#C79BDD] transition-colors duration-300",
    badgeBg: "bg-[#E5CDEE] dark:bg-[#C79BDD] transition-colors duration-300",
    badgeText: "text-[#534150] dark:text-[#04060C] transition-colors duration-300",
    accentText: "text-[#534150] dark:text-[#04060C] transition-colors duration-300",
    tabAccentBorder: "border-b-2 border-[#534150] dark:border-[#C79BDD] transition-colors duration-300",
    cardBorderHover: "hover:border-[#534150] dark:hover:border-[#C79BDD] transition-colors duration-300",
    cardTabBg: "bg-[#E5CDEE] dark:bg-[#C79BDD] transition-colors duration-300",
    cardTabBorder: "border-[#DCBDE6] dark:border-[#C79BDD] transition-colors duration-300",
    cardBgHex: "#E5CDEE",
    borderHex: "#DCBDE6",
    textHex: "#534150",
    docLinePrimary: "#C79BDD",
    docLineSecondary: "#DCBDE6",
    folderBackBg: "#DCBDE6",        // Blueberry Sorbet Orchid back tab
    folderPocketBg: "#E5CDEE",      // Blueberry Sorbet Orchid pocket
    codeTextColor: "#534150",       // #534150 per spec
    pillBg: "bg-[#E5CDEE] dark:bg-[#C79BDD] transition-colors duration-300",
    pillBorder: "border-transparent",
    pillText: "text-[#534150] dark:text-[#04060C] transition-colors duration-300",
  },
  clay: {
    id: "clay",
    label: "Salmon",
    dotClass: "bg-[#F4A68A]",
    dotHex: "#F4A68A",
    folderIconClass: "text-[#66453A] fill-[#FBD3C2]/50",
    folderIconHex: "#F4A68A",
    folderHeaderBg: "bg-[#FBD3C2] dark:bg-[#F4A68A] transition-colors duration-300",
    folderHeaderBorder: "border-[#F7C1AC] dark:border-[#F4A68A] transition-colors duration-300",
    badgeBg: "bg-[#FBD3C2] dark:bg-[#F4A68A] transition-colors duration-300",
    badgeText: "text-[#66453A] dark:text-[#04060C] transition-colors duration-300",
    accentText: "text-[#66453A] dark:text-[#04060C] transition-colors duration-300",
    tabAccentBorder: "border-b-2 border-[#66453A] dark:border-[#F4A68A] transition-colors duration-300",
    cardBorderHover: "hover:border-[#66453A] dark:hover:border-[#F4A68A] transition-colors duration-300",
    cardTabBg: "bg-[#FBD3C2] dark:bg-[#F4A68A] transition-colors duration-300",
    cardTabBorder: "border-[#F7C1AC] dark:border-[#F4A68A] transition-colors duration-300",
    cardBgHex: "#FBD3C2",
    borderHex: "#F7C1AC",
    textHex: "#66453A",
    docLinePrimary: "#F4A68A",
    docLineSecondary: "#F7C1AC",
    folderBackBg: "#F7C1AC",        // Blueberry Sorbet Salmon back tab
    folderPocketBg: "#FBD3C2",      // Blueberry Sorbet Salmon pocket
    codeTextColor: "#66453A",       // #66453A per spec
    pillBg: "bg-[#FBD3C2] dark:bg-[#F4A68A] transition-colors duration-300",
    pillBorder: "border-transparent",
    pillText: "text-[#66453A] dark:text-[#04060C] transition-colors duration-300",
  },
  graphite: {
    id: "graphite",
    label: "Graphite",
    dotClass: "bg-[#475569]",
    dotHex: "#475569",
    folderIconClass: "text-[#1E293B] fill-[#CBD5E1]/70",
    folderIconHex: "#475569",
    folderHeaderBg: "bg-[#F1F5F9]",
    folderHeaderBorder: "border-[#CBD5E1]",
    badgeBg: "bg-[#F8FAFC]",
    badgeText: "text-[#1E293B]",
    accentText: "text-[#1E293B]",
    tabAccentBorder: "border-b-2 border-[#475569]",
    cardBorderHover: "hover:border-[#475569]",
    cardTabBg: "bg-[#F1F5F9]",
    cardTabBorder: "border-[#CBD5E1]",
    cardBgHex: "#F8FAFC",
    borderHex: "#CBD5E1",
    textHex: "#1E293B",
    docLinePrimary: "#94A3B8",
    docLineSecondary: "#CBD5E1",
    folderBackBg: "#CBD5E1",        // Solid darker pastel slate
    folderPocketBg: "#F8FAFC",      // Solid lighter pastel slate-50 front pocket
    codeTextColor: "#0F172A",       // Deep slate-900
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
