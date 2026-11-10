import type { AccentColor, CourseFolderLayers } from "@/stores/theme-store";
import { APPEARANCE_THEMES, type WorkspaceTheme } from "@/lib/appearance-themes.generated";

/**
 * Course colours are theme-owned ordered slots (ADR-004 §4). Every value here is a CSS
 * variable from src/app/kyu-themes.css, so folders, chips, dots and calendar events follow
 * the active theme and colour mode. The legacy AccentColor key only selects the slot.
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

export interface PastelPalette {
  slot: CourseSlot;
  /** Fill of folders, chips and events. */
  cardBgHex: string;
  /** Folder back panel and tab. */
  folderBackBg: string;
  folderPocketBg: string;
  borderHex: string;
  /** Course label colour on the fill (darkened hue in light, near-black in dark). */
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

// Literal class names so Tailwind can see them.
const SLOT_CLASSES: Record<CourseSlot, { dot: string; textDot: string; bg: string; text: string }> = {
  1: { dot: "bg-course-1-dot", textDot: "text-course-1-dot", bg: "bg-course-1-bg", text: "text-course-1-text" },
  2: { dot: "bg-course-2-dot", textDot: "text-course-2-dot", bg: "bg-course-2-bg", text: "text-course-2-text" },
  3: { dot: "bg-course-3-dot", textDot: "text-course-3-dot", bg: "bg-course-3-bg", text: "text-course-3-text" },
  4: { dot: "bg-course-4-dot", textDot: "text-course-4-dot", bg: "bg-course-4-bg", text: "text-course-4-text" },
  5: { dot: "bg-course-5-dot", textDot: "text-course-5-dot", bg: "bg-course-5-bg", text: "text-course-5-text" },
  6: { dot: "bg-course-6-dot", textDot: "text-course-6-dot", bg: "bg-course-6-bg", text: "text-course-6-text" },
  7: { dot: "bg-course-7-dot", textDot: "text-course-7-dot", bg: "bg-course-7-bg", text: "text-course-7-text" },
};

function paletteForSlot(slot: CourseSlot): PastelPalette {
  const v = (k: string) => `var(--course-${slot}-${k})`;
  const c = SLOT_CLASSES[slot];
  return {
    slot,
    cardBgHex: v("bg"),
    folderBackBg: v("tab"),
    folderPocketBg: v("bg"),
    borderHex: v("edge"),
    textHex: v("text"),
    codeTextColor: v("text"),
    titleHex: v("title"),
    copyHex: v("copy"),
    footBg: v("foot"),
    dotHex: v("dot"),
    docLinePrimary: v("dot"),
    dotClass: c.dot,
    dotTextClass: c.textDot,
    badgeBg: `${c.bg} transition-colors duration-300`,
    badgeText: `${c.text} transition-colors duration-300`,
    pillBg: `${c.bg} transition-colors duration-300`,
    pillText: `${c.text} transition-colors duration-300`,
  };
}

export function getPastelScheme(colorKey?: string, customLayers?: CourseFolderLayers): PastelPalette {
  if (customLayers) {
    return {
      slot: 1,
      cardBgHex: customLayers.layer1,
      folderBackBg: customLayers.layer2,
      folderPocketBg: customLayers.layer1,
      borderHex: customLayers.layer2,
      textHex: customLayers.layer3,
      codeTextColor: customLayers.layer3,
      titleHex: customLayers.layer3,
      copyHex: customLayers.layer3,
      footBg: customLayers.layer1,
      dotHex: customLayers.layer1,
      docLinePrimary: customLayers.layer1,
      dotClass: "",
      dotTextClass: "",
      badgeBg: "",
      badgeText: "",
      pillBg: "",
      pillText: "",
    };
  }
  const slot = SLOT_BY_COURSE_KEY[colorKey as AccentColor] ?? 1;
  return paletteForSlot(slot);
}

export const COURSE_KEYS = Object.keys(SLOT_BY_COURSE_KEY) as AccentColor[];

/** The active theme's name for the slot a course key selects, e.g. "Baby blue". */
export function courseSlotName(theme: WorkspaceTheme, colorKey: AccentColor): string {
  const slot = SLOT_BY_COURSE_KEY[colorKey];
  const t = APPEARANCE_THEMES.find((x) => x.id === theme) ?? APPEARANCE_THEMES[0];
  return t.courses[slot - 1]?.name ?? `Colour ${slot}`;
}
