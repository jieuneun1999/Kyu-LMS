"use client";

import { useSyncExternalStore } from "react";
import type { AccentColor, CourseFolderLayers, WorkspaceFrame } from "@/stores/theme-store";
import {
  APPEARANCE_THEMES,
  DEFAULT_WORKSPACE_THEME,
  type WorkspaceTheme,
} from "@/lib/appearance-themes.generated";

/**
 * Course colours are theme-owned ordered slots (ADR-004 §4) with optional arbitrary HEX customization.
 * All components resolve course visuals through `resolveCourseVisuals` or `deriveCourseVisualsFromHex`
 * keyed by stable `course.id` so custom colors and default slots propagate uniformly with WCAG AA contrast.
 */
export type CourseSlot = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const SLOT_BY_COURSE_KEY: Record<AccentColor, CourseSlot> = {
  "campus-blue": 1,
  teal: 2,
  violet: 3,
  clay: 4,
  graphite: 5,
};

export const COURSE_KEY_BY_SLOT = Object.fromEntries(
  Object.entries(SLOT_BY_COURSE_KEY).map(([key, slot]) => [slot, key])
) as Record<CourseSlot, AccentColor>;

export const COURSE_KEYS = Object.keys(SLOT_BY_COURSE_KEY) as AccentColor[];

export interface PastelPalette {
  slot: CourseSlot;
  /** Fill of folders, chips and events. */
  cardBgHex: string;
  /** Folder back panel and tab. */
  folderBackBg: string;
  folderPocketBg: string;
  borderHex: string;
  /** Course label colour on the fill (WCAG >= 4.5:1 against cardBgHex). */
  textHex: string;
  codeTextColor: string;
  titleHex: string;
  copyHex: string;
  footBg: string;
  dotHex: string;
  docLinePrimary: string;
  dotClass: string;
  dotTextClass: string;
  badgeBg: string;
  badgeText: string;
  pillBg: string;
  pillText: string;
}

export interface CourseVisuals extends PastelPalette {
  /** Resolved canonical 6-digit uppercase base HEX (either theme slot or custom HEX). */
  baseHex: string;
  /** Resolved preset key when known, or null if pure custom override. */
  colorKey: AccentColor;
  /** True when user has an explicit custom HEX / multi-layer override for this course. */
  isCustomized: boolean;
  /** Badge / chip background & accessible text & border distinct from folder fill. */
  badgeBgHex: string;
  badgeTextHex: string;
  badgeBorderHex: string;
  /** Hairline divider inside course cards / hero headers. */
  dividerHex: string;
  /** Sidebar unselected folder icon tint (guaranteed legible on active sidebar frame). */
  sidebarIconHex: string;
  /** Sidebar selected course background, WCAG-verified text, and visible border. */
  sidebarActiveBg: string;
  sidebarActiveText: string;
  sidebarActiveBorder: string;
}

export interface CourseColorLookup {
  id?: string | null;
  code?: string | null;
  name?: string | null;
}

export interface ResolveCourseVisualsOptions {
  course?: CourseColorLookup | null;
  colorKeyOverride?: AccentColor | string | null;
  customOverride?: CourseFolderLayers | string | null;
  courseColors?: Record<string, AccentColor>;
  customCourseColors?: Record<string, CourseFolderLayers>;
  workspaceTheme?: WorkspaceTheme;
  workspaceFrame?: WorkspaceFrame;
  isDark?: boolean;
}

export interface CoursePresetSwatch {
  colorKey: AccentColor;
  slot: CourseSlot;
  name: string;
  hex: string;
  lightHex: string;
  darkHex: string;
  layers: CourseFolderLayers;
}

// =============================================================================
// PURE COLOR CONVERSION & WCAG CONTRAST UTILITIES
// =============================================================================

export function normalizeHex(input?: string | null): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split("")
      .map((ch) => ch + ch)
      .join("");
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  const clean = normalized.slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return (`#${toHex(r)}${toHex(g)}${toHex(b)}`).toUpperCase();
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
        break;
      case gn:
        h = ((bn - rn) / d + 2) / 6;
        break;
      case bn:
        h = ((rn - gn) / d + 4) / 6;
        break;
    }
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hn = ((h % 360) + 360) % 360 / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const val = Math.round(ln * 255);
    return { r: val, g: val, b: val };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;

  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

export function mixHex(hexA: string, hexB: string, weightA: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return normalizeHex(hexA) ?? normalizeHex(hexB) ?? "#141B2E";
  const w = Math.max(0, Math.min(1, weightA));
  return rgbToHex(
    a.r * w + b.r * (1 - w),
    a.g * w + b.g * (1 - w),
    a.b * w + b.b * (1 - w)
  );
}

export function getRelativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const [rs, gs, bs] = [rgb.r, rgb.g, rgb.b].map((val) => {
    const c = val / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 1;
  const lumA = getRelativeLuminance(a);
  const lumB = getRelativeLuminance(b);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Guarantees a foreground color with at least `minContrast` (default 4.5:1 WCAG AA)
 * against `bgHex`, preferring Kyu's dark slate ink or crisp white where possible.
 */
export function pickAccessibleForeground(
  bgHex: string,
  preferredDark = "#141B2E",
  preferredLight = "#FFFFFF",
  minContrast = 4.5
): string {
  const normalizedBg = normalizeHex(bgHex) ?? "#C8DDF8";
  const rgb = hexToRgb(normalizedBg)!;
  const lum = getRelativeLuminance(rgb);

  const darkCandidates = [preferredDark, "#0E1430", "#090D16", "#000000"];
  const lightCandidates = [preferredLight, "#F8FAFC", "#FFFFFF"];

  const primaryOrder = lum > 0.179 ? [...darkCandidates, ...lightCandidates] : [...lightCandidates, ...darkCandidates];
  for (const candidate of primaryOrder) {
    const norm = normalizeHex(candidate);
    if (norm && getContrastRatio(normalizedBg, norm) >= minContrast) {
      return norm;
    }
  }

  // Fallback mathematically guaranteed >= 4.5:1
  const vsBlack = getContrastRatio(normalizedBg, "#000000");
  const vsWhite = getContrastRatio(normalizedBg, "#FFFFFF");
  return vsBlack >= vsWhite ? "#000000" : "#FFFFFF";
}

export function calculateBackLayer(frontHex: string, isDark = false): string {
  const rgb = hexToRgb(frontHex);
  if (!rgb) return "#B0CEF6";
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

  // Near-black surfaces need a lifted back tab so the flap remains distinct.
  if (hsl.l <= 16) {
    const newL = Math.min(34, hsl.l + (isDark ? 12 : 16));
    const newS = hsl.s === 0 ? 12 : hsl.s;
    const lifted = hslToRgb(hsl.h || 222, newS, newL);
    return rgbToHex(lifted.r, lifted.g, lifted.b);
  }

  // Pure/near-white surfaces need a gentle cool slate edge.
  if (hsl.l >= 94 && hsl.s <= 10) {
    return "#CBD5E1";
  }

  const newL = Math.max(12, hsl.l - (isDark ? 12 : 10));
  const newS = hsl.s === 0 ? 0 : Math.min(95, hsl.s + 6);
  const backRgb = hslToRgb(hsl.h, newS, newL);
  return rgbToHex(backRgb.r, backRgb.g, backRgb.b);
}

export function calculateTextColor(bgHex: string): string {
  const norm = normalizeHex(bgHex) ?? "#C8DDF8";
  const rgb = hexToRgb(norm)!;
  const lum = getRelativeLuminance(rgb);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

  if (lum > 0.179) {
    // Prefer a cohesive darkened hue on pastels when >= 4.5:1, else Kyu slate ink.
    const tintedRgb = hslToRgb(hsl.h, Math.min(48, Math.max(18, hsl.s * 0.65)), 22);
    const tintedDark = rgbToHex(tintedRgb.r, tintedRgb.g, tintedRgb.b);
    return pickAccessibleForeground(norm, tintedDark, "#FFFFFF", 4.5);
  }

  return pickAccessibleForeground(norm, "#141B2E", "#FFFFFF", 4.5);
}

export function calculateFolderIconColor(bgHex: string): string {
  const norm = normalizeHex(bgHex) ?? "#C8DDF8";
  const rgb = hexToRgb(norm)!;
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const lum = getRelativeLuminance(rgb);

  if (lum < 0.22) {
    return "#FFFFFF";
  }
  const iconRgb = hslToRgb(hsl.h, Math.min(85, hsl.s + 10), Math.max(20, hsl.l - 34));
  const iconHex = rgbToHex(iconRgb.r, iconRgb.g, iconRgb.b);
  return getContrastRatio(norm, iconHex) >= 4.5
    ? iconHex
    : pickAccessibleForeground(norm, "#141B2E", "#FFFFFF", 4.5);
}

function adaptCustomHexForDarkSurface(baseHex: string): string {
  const rgb = hexToRgb(baseHex);
  if (!rgb) return baseHex;
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

  // Soften very bright custom pastels / whites in dark mode so surfaces avoid harsh glare
  // while preserving hue and recognizable lightness.
  if (hsl.l > 82) {
    const adaptedL = 68 + (hsl.l - 82) * 0.45;
    const adaptedS = hsl.s <= 8 ? 14 : Math.min(88, hsl.s * 0.92);
    const nextRgb = hslToRgb(hsl.h || 220, adaptedS, adaptedL);
    return rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
  }
  return baseHex;
}

function deriveSidebarIconHex(baseHex: string, sidebarDark: boolean): string {
  const rgb = hexToRgb(baseHex);
  if (!rgb) return "#C8DDF8";
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const sidebarBg = sidebarDark ? "#121729" : "#FFFFFF";

  if (sidebarDark) {
    if (getContrastRatio(sidebarBg, baseHex) >= 4.5) return baseHex;
    const liftedL = Math.max(66, hsl.l);
    const liftedS = hsl.s <= 6 ? 14 : Math.min(90, hsl.s);
    const nextRgb = hslToRgb(hsl.h || 220, liftedS, liftedL);
    const candidate = rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
    return getContrastRatio(sidebarBg, candidate) >= 4.5 ? candidate : "#CBD5E1";
  }

  if (getContrastRatio(sidebarBg, baseHex) >= 3.2) return baseHex;
  const deepenedL = Math.min(44, Math.max(28, hsl.l));
  const deepenedS = hsl.s <= 6 ? 18 : Math.min(85, Math.max(40, hsl.s));
  const nextRgb = hslToRgb(hsl.h || 220, deepenedS, deepenedL);
  return rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
}

function deriveDotHex(baseHex: string, isDark: boolean): string {
  const rgb = hexToRgb(baseHex);
  if (!rgb) return "#7497C6";
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const targetL = isDark ? Math.max(54, Math.min(72, hsl.l)) : Math.max(38, Math.min(60, hsl.l - 16));
  const targetS = hsl.s <= 8 ? 18 : Math.min(92, Math.max(38, hsl.s));
  const dotRgb = hslToRgb(hsl.h || 220, targetS, targetL);
  return rgbToHex(dotRgb.r, dotRgb.g, dotRgb.b);
}

function ensureCopyContrast(cardBgHex: string, titleHex: string): string {
  const candidate = mixHex(titleHex, cardBgHex, 0.84);
  return getContrastRatio(cardBgHex, candidate) >= 4.6 ? candidate : titleHex;
}

// =============================================================================
// SLOT & THEME METADATA HELPERS
// =============================================================================

const SLOT_CLASSES: Record<CourseSlot, { dot: string; textDot: string; bg: string; text: string }> = {
  1: { dot: "bg-course-1-dot", textDot: "text-course-1-dot", bg: "bg-course-1-bg", text: "text-course-1-text" },
  2: { dot: "bg-course-2-dot", textDot: "text-course-2-dot", bg: "bg-course-2-bg", text: "text-course-2-text" },
  3: { dot: "bg-course-3-dot", textDot: "text-course-3-dot", bg: "bg-course-3-bg", text: "text-course-3-text" },
  4: { dot: "bg-course-4-dot", textDot: "text-course-4-dot", bg: "bg-course-4-bg", text: "text-course-4-text" },
  5: { dot: "bg-course-5-dot", textDot: "text-course-5-dot", bg: "bg-course-5-bg", text: "text-course-5-text" },
  6: { dot: "bg-course-6-dot", textDot: "text-course-6-dot", bg: "bg-course-6-bg", text: "text-course-6-text" },
  7: { dot: "bg-course-7-dot", textDot: "text-course-7-dot", bg: "bg-course-7-bg", text: "text-course-7-text" },
};

export function getDefaultCourseColorKey(course?: CourseColorLookup | null): AccentColor {
  const code = (course?.code || "").toUpperCase();
  const id = (course?.id || "").toLowerCase();
  const name = (course?.name || "").toLowerCase();

  if (code === "IM201" || id === "course-im201" || name.includes("information management")) {
    return "teal";
  }
  if (code === "DSA301" || code === "DSA" || id === "course-dsa301" || name.includes("data structure")) {
    return "violet";
  }
  if (code === "PM101" || id === "course-pm101" || name.includes("project management")) {
    return "clay";
  }
  if (code === "OOP201" || id === "course-oop201" || name.includes("object oriented")) {
    return "graphite";
  }
  return "campus-blue";
}

export function getThemeSlotHex(
  themeId: WorkspaceTheme = DEFAULT_WORKSPACE_THEME,
  colorKey: AccentColor = "campus-blue",
  isDark = false
): string {
  const slot = SLOT_BY_COURSE_KEY[colorKey] ?? 1;
  const theme =
    APPEARANCE_THEMES.find((t) => t.id === themeId) ??
    APPEARANCE_THEMES.find((t) => t.id === DEFAULT_WORKSPACE_THEME) ??
    APPEARANCE_THEMES[0];
  const entry = theme.courses[slot - 1] ?? theme.courses[0];
  return (isDark ? entry?.dark : entry?.light) || "#C8DDF8";
}

export function getCoursePresetSwatches(
  themeId: WorkspaceTheme = DEFAULT_WORKSPACE_THEME,
  isDark = false
): CoursePresetSwatch[] {
  const theme =
    APPEARANCE_THEMES.find((t) => t.id === themeId) ??
    APPEARANCE_THEMES.find((t) => t.id === DEFAULT_WORKSPACE_THEME) ??
    APPEARANCE_THEMES[0];

  return COURSE_KEYS.map((colorKey) => {
    const slot = SLOT_BY_COURSE_KEY[colorKey];
    const entry = theme.courses[slot - 1] ?? theme.courses[0];
    const lightHex = entry?.light ?? "#C8DDF8";
    const darkHex = entry?.dark ?? "#8DB8F2";
    const activeHex = isDark ? darkHex : lightHex;
    return {
      colorKey,
      slot,
      name: entry?.name ?? `Colour ${slot}`,
      hex: activeHex,
      lightHex,
      darkHex,
      layers: {
        layer1: lightHex,
        layer2: calculateBackLayer(lightHex, false),
        layer3: calculateTextColor(lightHex),
      },
    };
  });
}

// =============================================================================
// UNIFIED VISUAL DERIVATION
// =============================================================================

export function deriveCourseVisualsFromHex(
  hex: string,
  options?: {
    isDark?: boolean;
    sidebarDark?: boolean;
    slot?: CourseSlot;
    colorKey?: AccentColor;
    layer2?: string;
    layer3?: string;
    isCustomized?: boolean;
  }
): CourseVisuals {
  const isDark = Boolean(options?.isDark);
  const sidebarDark = options?.sidebarDark ?? true;
  const slot: CourseSlot = options?.slot ?? 1;
  const colorKey: AccentColor = options?.colorKey ?? COURSE_KEY_BY_SLOT[slot] ?? "campus-blue";
  const isCustomized = Boolean(options?.isCustomized);

  const rawBase = normalizeHex(hex) ?? "#C8DDF8";
  const cardBgHex = isCustomized && isDark ? adaptCustomHexForDarkSurface(rawBase) : rawBase;

  const customLayer2 = normalizeHex(options?.layer2);
  const rawLayer2 = customLayer2 ?? calculateBackLayer(rawBase, isDark);
  const folderBackBg =
    isCustomized && isDark && customLayer2
      ? adaptCustomHexForDarkSurface(rawLayer2)
      : customLayer2 && !isDark
        ? customLayer2
        : calculateBackLayer(cardBgHex, isDark);

  const cardRgb = hexToRgb(cardBgHex)!;
  const cardLum = getRelativeLuminance(cardRgb);

  const computedTitle = calculateTextColor(cardBgHex);
  const explicitLayer3 = normalizeHex(options?.layer3);
  const accessibleText =
    explicitLayer3 && getContrastRatio(cardBgHex, explicitLayer3) >= 4.5
      ? explicitLayer3
      : computedTitle;

  const copyHex = ensureCopyContrast(cardBgHex, accessibleText);

  const borderHex =
    cardLum < 0.08
      ? mixHex(cardBgHex, "#FFFFFF", 0.72)
      : cardLum > 0.85
        ? mixHex(cardBgHex, "#94A3B8", 0.55)
        : mixHex(cardBgHex, folderBackBg, 0.45);

  const dotHex = deriveDotHex(rawBase, isDark);
  const badgeBgHex =
    cardLum > 0.25
      ? mixHex("#FFFFFF", cardBgHex, 0.72)
      : mixHex("#FFFFFF", cardBgHex, 0.14);
  const badgeBorderHex =
    cardLum > 0.25
      ? mixHex(folderBackBg, "#94A3B8", 0.65)
      : mixHex("#FFFFFF", cardBgHex, 0.26);
  const badgeTextHex = pickAccessibleForeground(badgeBgHex, "#141B2E", "#FFFFFF", 4.5);

  const dividerHex = cardLum > 0.25 ? "rgba(15, 23, 42, 0.12)" : "rgba(255, 255, 255, 0.18)";

  // Sidebar selected state derives cleanly from course hue while ensuring >= 4.5:1 text legibility
  const sidebarActiveBg = cardBgHex;
  const sidebarActiveText = pickAccessibleForeground(sidebarActiveBg, "#0E1430", "#FFFFFF", 4.5);
  const sidebarActiveLum = getRelativeLuminance(hexToRgb(sidebarActiveBg)!);
  const sidebarActiveBorder = sidebarDark
    ? sidebarActiveLum < 0.1
      ? mixHex(sidebarActiveBg, "#FFFFFF", 0.62)
      : folderBackBg
    : sidebarActiveLum > 0.82
      ? mixHex(sidebarActiveBg, "#64748B", 0.65)
      : folderBackBg;

  const sidebarIconHex = deriveSidebarIconHex(rawBase, sidebarDark);
  const slotClasses = SLOT_CLASSES[slot];

  return {
    slot,
    baseHex: rawBase,
    colorKey,
    isCustomized,
    cardBgHex,
    folderBackBg,
    folderPocketBg: cardBgHex,
    borderHex,
    textHex: accessibleText,
    codeTextColor: accessibleText,
    titleHex: accessibleText,
    copyHex,
    footBg: isDark ? "rgba(15, 23, 42, 0.28)" : "rgba(255, 255, 255, 0.52)",
    dotHex,
    docLinePrimary: dotHex,
    dotClass: isCustomized ? "" : slotClasses.dot,
    dotTextClass: isCustomized ? "" : slotClasses.textDot,
    badgeBg: "",
    badgeText: "",
    pillBg: "",
    pillText: "",
    badgeBgHex,
    badgeTextHex,
    badgeBorderHex,
    dividerHex,
    sidebarIconHex,
    sidebarActiveBg,
    sidebarActiveText,
    sidebarActiveBorder,
  };
}

/**
 * Single authoritative entry point resolving course visual tokens across every surface.
 * Precedence:
 * 1. Explicit customOverride (prop / live preview)
 * 2. Stored customCourseColors[course.id] (only falls back to [course.code] if course.id is absent)
 * 3. Stored courseColors[course.id] -> active theme slot HEX
 * 4. Default course key (getDefaultCourseColorKey) -> active theme slot HEX
 */
export function resolveCourseVisuals(options: ResolveCourseVisualsOptions): CourseVisuals {
  const {
    course,
    colorKeyOverride,
    customOverride,
    courseColors,
    customCourseColors,
    workspaceTheme = DEFAULT_WORKSPACE_THEME,
    workspaceFrame = "night",
    isDark = false,
  } = options;

  const sidebarDark = isDark || workspaceFrame === "night";
  const courseId = course?.id?.trim() || "";
  const courseCode = course?.code?.trim() || "";

  // Determine slot key strictly by stable course.id first (falling back to code only when id is absent)
  const storedKey =
    (colorKeyOverride && colorKeyOverride in SLOT_BY_COURSE_KEY
      ? (colorKeyOverride as AccentColor)
      : undefined) ||
    (courseId ? courseColors?.[courseId] : undefined) ||
    (!courseId && courseCode ? courseColors?.[courseCode] : undefined);

  const colorKey = storedKey ?? getDefaultCourseColorKey(course);
  const slot = SLOT_BY_COURSE_KEY[colorKey] ?? 1;

  // Resolve custom layers override
  let resolvedLayers: CourseFolderLayers | null = null;
  if (typeof customOverride === "string") {
    const norm = normalizeHex(customOverride);
    if (norm) {
      resolvedLayers = {
        layer1: norm,
        layer2: calculateBackLayer(norm, false),
        layer3: calculateTextColor(norm),
      };
    }
  } else if (customOverride && normalizeHex(customOverride.layer1)) {
    resolvedLayers = customOverride;
  } else if (courseId && customCourseColors?.[courseId] && normalizeHex(customCourseColors[courseId].layer1)) {
    resolvedLayers = customCourseColors[courseId];
  } else if (!courseId && courseCode && customCourseColors?.[courseCode] && normalizeHex(customCourseColors[courseCode].layer1)) {
    resolvedLayers = customCourseColors[courseCode];
  }

  if (resolvedLayers) {
    return deriveCourseVisualsFromHex(resolvedLayers.layer1, {
      isDark,
      sidebarDark,
      slot,
      colorKey,
      layer2: resolvedLayers.layer2,
      layer3: resolvedLayers.layer3,
      isCustomized: true,
    });
  }

  const slotHex = getThemeSlotHex(workspaceTheme, colorKey, isDark);
  return deriveCourseVisualsFromHex(slotHex, {
    isDark,
    sidebarDark,
    slot,
    colorKey,
    isCustomized: false,
  });
}

// Backward-compatible helper preserving existing signature cleanly.
export function getPastelScheme(colorKey?: string, customLayers?: CourseFolderLayers): PastelPalette {
  const resolved = resolveCourseVisuals({
    colorKeyOverride: colorKey,
    customOverride: customLayers,
  });
  return resolved;
}

/** The active theme's name for the slot a course key selects, e.g. "Baby blue". */
export function courseSlotName(theme: WorkspaceTheme, colorKey: AccentColor): string {
  const slot = SLOT_BY_COURSE_KEY[colorKey];
  const t = APPEARANCE_THEMES.find((x) => x.id === theme) ?? APPEARANCE_THEMES[0];
  return t.courses[slot - 1]?.name ?? `Colour ${slot}`;
}

// =============================================================================
// REACTIVE DARK MODE OBSERVER (SSR-SAFE, NO SYNC SETSTATE IN EFFECT)
// =============================================================================

function subscribeDarkMode(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const observer = new MutationObserver(() => callback());
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme"],
  });
  const mql =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;
  mql?.addEventListener?.("change", callback);
  return () => {
    observer.disconnect();
    mql?.removeEventListener?.("change", callback);
  };
}

function getDarkModeSnapshot(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function getDarkModeServerSnapshot(): boolean {
  return false;
}

export function useResolvedDarkMode(): boolean {
  return useSyncExternalStore(
    subscribeDarkMode,
    getDarkModeSnapshot,
    getDarkModeServerSnapshot
  );
}
