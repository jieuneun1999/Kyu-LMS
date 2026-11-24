"use client";

import { create } from "zustand";
import {
  APPEARANCE_THEMES,
  DEFAULT_WORKSPACE_THEME,
  type WorkspaceTheme,
} from "@/lib/appearance-themes.generated";

export type { WorkspaceTheme };

export type ColorMode = "light" | "dark" | "system";
export type AccentColor = "campus-blue" | "teal" | "violet" | "clay" | "graphite";
export type WorkspaceFrame = "night" | "quiet" | "campus";
export type ListDensity = "comfortable" | "compact";

export interface CourseFolderLayers {
  layer1: string; // 1st Layer: Front Layer (Folder front / card body)
  layer2: string; // 2nd Layer: Back Layer (Back flap / tab)
  layer3: string; // 3rd Layer: Text Color (High-contrast label)
}

export interface CourseColorConfig {
  id: string;
  name: string;
  code: string;
  color: AccentColor;
}

interface ThemeState {
  colorMode: ColorMode;
  accentColor: AccentColor;
  workspaceFrame: WorkspaceFrame;
  workspaceTheme: WorkspaceTheme;
  density: ListDensity;
  courseColors: Record<string, AccentColor>;
  customCourseColors: Record<string, CourseFolderLayers>;
  hasHydrated: boolean;

  setColorMode: (mode: ColorMode) => void;
  setAccentColor: (accent: AccentColor) => void;
  setWorkspaceFrame: (frame: WorkspaceFrame) => void;
  setWorkspaceTheme: (theme: WorkspaceTheme) => void;
  setDensity: (density: ListDensity) => void;
  setCourseColor: (courseId: string, color: AccentColor) => void;
  setCustomCourseColor: (courseId: string, layers: CourseFolderLayers) => void;
  resetTheme: () => void;
  initTheme: () => void;
}

const DEFAULT_COURSE_COLORS: Record<string, AccentColor> = {
  "course-net101": "campus-blue",
  "course-im201": "teal",
  "course-dsa301": "violet",
  "course-pm101": "clay",
  "course-oop201": "graphite",
  NET101: "campus-blue",
  IM201: "teal",
  DSA301: "violet",
  DSA: "violet",
  PM101: "clay",
  OOP201: "graphite",
};

export function parseWorkspaceTheme(value: string | null | undefined): WorkspaceTheme {
  return APPEARANCE_THEMES.find((t) => t.id === value)?.id ?? DEFAULT_WORKSPACE_THEME;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  // Server and first client render share these defaults (no hydration mismatch);
  // initTheme() loads the saved values after mount. layout.tsx paints saved colours before that.
  colorMode: "light",
  accentColor: "campus-blue",
  workspaceFrame: "night",
  workspaceTheme: DEFAULT_WORKSPACE_THEME,
  density: "comfortable",
  courseColors: DEFAULT_COURSE_COLORS,
  customCourseColors: {},
  hasHydrated: false,

  setColorMode: (colorMode) => {
    set({ colorMode });
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-theme-mode", colorMode);
      applyThemeToDOM(
        colorMode,
        get().accentColor,
        get().workspaceFrame,
        get().density,
        get().workspaceTheme,
        { animate: true }
      );
    }
  },

  setAccentColor: (accentColor) => {
    set({ accentColor });
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-accent-color", accentColor);
      applyThemeToDOM(get().colorMode, accentColor, get().workspaceFrame, get().density, get().workspaceTheme);
    }
  },

  setWorkspaceFrame: (workspaceFrame) => {
    set({ workspaceFrame });
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-workspace-frame", workspaceFrame);
      applyThemeToDOM(
        get().colorMode,
        get().accentColor,
        workspaceFrame,
        get().density,
        get().workspaceTheme,
        { animate: true }
      );
    }
  },

  setWorkspaceTheme: (workspaceTheme) => {
    set({ workspaceTheme });
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-workspace-theme", workspaceTheme);
      applyThemeToDOM(
        get().colorMode,
        get().accentColor,
        get().workspaceFrame,
        get().density,
        workspaceTheme,
        { animate: true }
      );
    }
  },

  setDensity: (density) => {
    set({ density });
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-density", density);
      applyThemeToDOM(get().colorMode, get().accentColor, get().workspaceFrame, density, get().workspaceTheme);
    }
  },

  setCourseColor: (courseId, color) => {
    set((state) => {
      const updated = { ...state.courseColors, [courseId]: color };
      // Map aliases for foolproof resolution
      if (courseId === "course-net101" || courseId === "NET101") {
        updated["course-net101"] = color;
        updated["NET101"] = color;
      } else if (courseId === "course-im201" || courseId === "IM201") {
        updated["course-im201"] = color;
        updated["IM201"] = color;
      } else if (courseId === "course-dsa301" || courseId === "DSA301" || courseId === "DSA") {
        updated["course-dsa301"] = color;
        updated["DSA301"] = color;
        updated["DSA"] = color;
      } else if (courseId === "course-pm101" || courseId === "PM101") {
        updated["course-pm101"] = color;
        updated["PM101"] = color;
      } else if (courseId === "course-oop201" || courseId === "OOP201") {
        updated["course-oop201"] = color;
        updated["OOP201"] = color;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("qcu-course-colors", JSON.stringify(updated));
      }
      return { courseColors: updated };
    });
  },

  setCustomCourseColor: (courseId, layers) => {
    set((state) => {
      const updated = { ...state.customCourseColors, [courseId]: layers };
      if (courseId === "course-net101" || courseId === "NET101") {
        updated["course-net101"] = layers;
        updated["NET101"] = layers;
      } else if (courseId === "course-im201" || courseId === "IM201") {
        updated["course-im201"] = layers;
        updated["IM201"] = layers;
      } else if (courseId === "course-dsa301" || courseId === "DSA301" || courseId === "DSA") {
        updated["course-dsa301"] = layers;
        updated["DSA301"] = layers;
        updated["DSA"] = layers;
      } else if (courseId === "course-pm101" || courseId === "PM101") {
        updated["course-pm101"] = layers;
        updated["PM101"] = layers;
      } else if (courseId === "course-oop201" || courseId === "OOP201") {
        updated["course-oop201"] = layers;
        updated["OOP201"] = layers;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("qcu-custom-course-colors", JSON.stringify(updated));
      }
      return { customCourseColors: updated };
    });
  },

  resetTheme: () => {
    set({
      colorMode: "light",
      accentColor: "campus-blue",
      workspaceFrame: "night",
      workspaceTheme: DEFAULT_WORKSPACE_THEME,
      density: "comfortable",
      courseColors: DEFAULT_COURSE_COLORS,
      customCourseColors: {},
    });
    if (typeof window !== "undefined") {
      localStorage.removeItem("qcu-theme-mode");
      localStorage.removeItem("qcu-accent-color");
      localStorage.removeItem("qcu-workspace-frame");
      localStorage.removeItem("qcu-workspace-theme");
      localStorage.removeItem("qcu-density");
      localStorage.removeItem("qcu-course-colors");
      localStorage.removeItem("qcu-custom-course-colors");
      applyThemeToDOM("light", "campus-blue", "night", "comfortable", DEFAULT_WORKSPACE_THEME, {
        animate: true,
      });
    }
  },

  initTheme: () => {
    if (typeof window === "undefined") return;
    const savedMode = (localStorage.getItem("qcu-theme-mode") as ColorMode) || "light";
    const savedAccent = (localStorage.getItem("qcu-accent-color") as AccentColor) || "campus-blue";
    const savedFrame = (localStorage.getItem("qcu-workspace-frame") as WorkspaceFrame) || "night";
    const savedTheme = parseWorkspaceTheme(localStorage.getItem("qcu-workspace-theme"));
    const savedDensity = (localStorage.getItem("qcu-density") as ListDensity) || "comfortable";
    
    let savedCourseColors = DEFAULT_COURSE_COLORS;
    try {
      const parsed = JSON.parse(localStorage.getItem("qcu-course-colors") || "");
      if (parsed && typeof parsed === "object") {
        savedCourseColors = { ...DEFAULT_COURSE_COLORS, ...parsed };
      }
    } catch {
      // use defaults
    }

    let savedCustomCourseColors: Record<string, CourseFolderLayers> = {};
    try {
      const parsedCustom = JSON.parse(localStorage.getItem("qcu-custom-course-colors") || "");
      if (parsedCustom && typeof parsedCustom === "object") {
        savedCustomCourseColors = parsedCustom;
      }
    } catch {
      // use defaults
    }

    set({
      colorMode: savedMode,
      accentColor: savedAccent,
      workspaceFrame: savedFrame,
      workspaceTheme: savedTheme,
      density: savedDensity,
      courseColors: savedCourseColors,
      customCourseColors: savedCustomCourseColors,
      hasHydrated: true,
    });

    applyThemeToDOM(savedMode, savedAccent, savedFrame, savedDensity, savedTheme, { animate: false });
  },
}));

let transitionTimer: ReturnType<typeof setTimeout> | null = null;
let transitionRaf: number | null = null;

export interface ApplyThemeOptions {
  animate?: boolean;
}

function hasThemeMismatch(
  el: HTMLElement,
  resolvedMode: "light" | "dark",
  accent: AccentColor,
  frame: WorkspaceFrame,
  density: ListDensity,
  theme: WorkspaceTheme,
  checkColorScheme: boolean
): boolean {
  return (
    el.getAttribute("data-theme") !== resolvedMode ||
    el.getAttribute("data-accent") !== accent ||
    el.getAttribute("data-frame") !== frame ||
    el.getAttribute("data-density") !== density ||
    el.getAttribute("data-workspace-theme") !== theme ||
    el.classList.contains("dark") !== (resolvedMode === "dark") ||
    (checkColorScheme && el.style.colorScheme !== resolvedMode)
  );
}

function writeThemeAttributes(
  el: HTMLElement,
  resolvedMode: "light" | "dark",
  accent: AccentColor,
  frame: WorkspaceFrame,
  density: ListDensity,
  theme: WorkspaceTheme,
  setColorScheme: boolean
): void {
  el.setAttribute("data-theme", resolvedMode);
  el.setAttribute("data-accent", accent);
  el.setAttribute("data-frame", frame);
  el.setAttribute("data-density", density);
  el.setAttribute("data-workspace-theme", theme);
  if (setColorScheme) {
    el.style.colorScheme = resolvedMode;
  }
  el.classList.toggle("dark", resolvedMode === "dark");
}

export function applyThemeToDOM(
  mode: ColorMode,
  accent: AccentColor,
  frame: WorkspaceFrame,
  density: ListDensity,
  theme: WorkspaceTheme = DEFAULT_WORKSPACE_THEME,
  options?: ApplyThemeOptions
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const body = document.body;

  // Resolve mode if 'system'
  const resolvedMode: "light" | "dark" =
    mode === "system"
      ? typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : mode === "dark"
        ? "dark"
        : "light";

  const rootChanged = hasThemeMismatch(root, resolvedMode, accent, frame, density, theme, true);
  const bodyChanged = body ? hasThemeMismatch(body, resolvedMode, accent, frame, density, theme, false) : false;

  if (!rootChanged && !bodyChanged) return;

  const shouldAnimate =
    options?.animate === true &&
    rootChanged &&
    typeof window !== "undefined" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (shouldAnimate) {
    if (transitionTimer !== null) {
      clearTimeout(transitionTimer);
      transitionTimer = null;
    }
    if (transitionRaf !== null && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(transitionRaf);
      transitionRaf = null;
    }
    root.classList.add("theme-transitioning");
  }

  if (rootChanged) {
    writeThemeAttributes(root, resolvedMode, accent, frame, density, theme, true);
  }

  if (body && bodyChanged) {
    writeThemeAttributes(body, resolvedMode, accent, frame, density, theme, false);
  }

  if (shouldAnimate) {
    const scheduleRemoval = () => {
      transitionTimer = setTimeout(() => {
        root.classList.remove("theme-transitioning");
        transitionTimer = null;
      }, 220);
    };

    if (typeof window.requestAnimationFrame === "function") {
      transitionRaf = window.requestAnimationFrame(() => {
        transitionRaf = null;
        scheduleRemoval();
      });
    } else {
      scheduleRemoval();
    }
  }
}
