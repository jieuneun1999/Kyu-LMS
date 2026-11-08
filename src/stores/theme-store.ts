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
  hasHydrated: boolean;

  setColorMode: (mode: ColorMode) => void;
  setAccentColor: (accent: AccentColor) => void;
  setWorkspaceFrame: (frame: WorkspaceFrame) => void;
  setWorkspaceTheme: (theme: WorkspaceTheme) => void;
  setDensity: (density: ListDensity) => void;
  setCourseColor: (courseId: string, color: AccentColor) => void;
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

function getStoredCourseColors(): Record<string, AccentColor> {
  if (typeof window === "undefined") return DEFAULT_COURSE_COLORS;
  try {
    const raw = localStorage.getItem("qcu-course-colors");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return { ...DEFAULT_COURSE_COLORS, ...parsed };
      }
    }
  } catch {
    // fallback
  }
  return DEFAULT_COURSE_COLORS;
}

export function parseWorkspaceTheme(value: string | null | undefined): WorkspaceTheme {
  return APPEARANCE_THEMES.find((t) => t.id === value)?.id ?? DEFAULT_WORKSPACE_THEME;
}

function getStoredItem<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return (raw as unknown as T) || fallback;
  } catch {
    return fallback;
  }
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  colorMode: getStoredItem<ColorMode>("qcu-theme-mode", "light"),
  accentColor: getStoredItem<AccentColor>("qcu-accent-color", "campus-blue"),
  workspaceFrame: getStoredItem<WorkspaceFrame>("qcu-workspace-frame", "night"), // Default to 'night' as featured in the Soft Academic Baseline!
  workspaceTheme: parseWorkspaceTheme(getStoredItem<string>("qcu-workspace-theme", DEFAULT_WORKSPACE_THEME)),
  density: getStoredItem<ListDensity>("qcu-density", "comfortable"),
  courseColors: getStoredCourseColors(),
  hasHydrated: typeof window !== "undefined",

  setColorMode: (colorMode) => {
    set({ colorMode });
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-theme-mode", colorMode);
      applyThemeToDOM(colorMode, get().accentColor, get().workspaceFrame, get().density, get().workspaceTheme);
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
      applyThemeToDOM(get().colorMode, get().accentColor, workspaceFrame, get().density, get().workspaceTheme);
    }
  },

  setWorkspaceTheme: (workspaceTheme) => {
    set({ workspaceTheme });
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-workspace-theme", workspaceTheme);
      applyThemeToDOM(get().colorMode, get().accentColor, get().workspaceFrame, get().density, workspaceTheme);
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

  resetTheme: () => {
    set({
      colorMode: "light",
      accentColor: "campus-blue",
      workspaceFrame: "night",
      workspaceTheme: DEFAULT_WORKSPACE_THEME,
      density: "comfortable",
      courseColors: DEFAULT_COURSE_COLORS,
    });
    if (typeof window !== "undefined") {
      localStorage.removeItem("qcu-theme-mode");
      localStorage.removeItem("qcu-accent-color");
      localStorage.removeItem("qcu-workspace-frame");
      localStorage.removeItem("qcu-workspace-theme");
      localStorage.removeItem("qcu-density");
      localStorage.removeItem("qcu-course-colors");
      applyThemeToDOM("light", "campus-blue", "night", "comfortable", DEFAULT_WORKSPACE_THEME);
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

    set({
      colorMode: savedMode,
      accentColor: savedAccent,
      workspaceFrame: savedFrame,
      workspaceTheme: savedTheme,
      density: savedDensity,
      courseColors: savedCourseColors,
      hasHydrated: true,
    });

    applyThemeToDOM(savedMode, savedAccent, savedFrame, savedDensity, savedTheme);
  },
}));

export function applyThemeToDOM(
  mode: ColorMode,
  accent: AccentColor,
  frame: WorkspaceFrame,
  density: ListDensity,
  theme: WorkspaceTheme = DEFAULT_WORKSPACE_THEME
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const body = document.body;

  // Resolve mode if 'system'
  let resolvedMode = mode;
  if (mode === "system") {
    resolvedMode = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  root.setAttribute("data-theme", resolvedMode);
  root.setAttribute("data-accent", accent);
  root.setAttribute("data-frame", frame);
  root.setAttribute("data-density", density);
  root.setAttribute("data-workspace-theme", theme);

  if (body) {
    body.setAttribute("data-theme", resolvedMode);
    body.setAttribute("data-accent", accent);
    body.setAttribute("data-frame", frame);
    body.setAttribute("data-density", density);
    body.setAttribute("data-workspace-theme", theme);
  }

  if (resolvedMode === "dark") {
    root.classList.add("dark");
    if (body) body.classList.add("dark");
  } else {
    root.classList.remove("dark");
    if (body) body.classList.remove("dark");
  }
}
