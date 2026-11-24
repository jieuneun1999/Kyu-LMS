"use client";

import { flushSync } from "react-dom";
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
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-theme-mode", colorMode);
    }
    commitThemeChange(get, set, { colorMode }, { animate: true });
  },

  setAccentColor: (accentColor) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-accent-color", accentColor);
    }
    commitThemeChange(get, set, { accentColor });
  },

  setWorkspaceFrame: (workspaceFrame) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-workspace-frame", workspaceFrame);
    }
    commitThemeChange(get, set, { workspaceFrame }, { animate: true });
  },

  setWorkspaceTheme: (workspaceTheme) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-workspace-theme", workspaceTheme);
    }
    commitThemeChange(get, set, { workspaceTheme }, { animate: true });
  },

  setDensity: (density) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("qcu-density", density);
    }
    commitThemeChange(get, set, { density });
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
    if (typeof window !== "undefined") {
      localStorage.removeItem("qcu-theme-mode");
      localStorage.removeItem("qcu-accent-color");
      localStorage.removeItem("qcu-workspace-frame");
      localStorage.removeItem("qcu-workspace-theme");
      localStorage.removeItem("qcu-density");
      localStorage.removeItem("qcu-course-colors");
      localStorage.removeItem("qcu-custom-course-colors");
    }
    commitThemeChange(
      get,
      set,
      {
        colorMode: "light",
        accentColor: "campus-blue",
        workspaceFrame: "night",
        workspaceTheme: DEFAULT_WORKSPACE_THEME,
        density: "comfortable",
        courseColors: DEFAULT_COURSE_COLORS,
        customCourseColors: {},
      },
      { animate: true }
    );
  },

  initTheme: () => {
    if (typeof window === "undefined") return;
    if (typeof document !== "undefined") {
      cancelActiveThemeTransition(document.documentElement);
    }
    pendingThemePatch = null;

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

type ThemePatch = Partial<
  Pick<
    ThemeState,
    | "colorMode"
    | "accentColor"
    | "workspaceFrame"
    | "workspaceTheme"
    | "density"
    | "courseColors"
    | "customCourseColors"
  >
>;

let activeThemeTransition: ViewTransition | null = null;
let activeTransitionToken = 0;
let hasUncommittedTransitionCallback = false;
let transitionTimer: ReturnType<typeof setTimeout> | null = null;
let transitionRaf: number | null = null;
let pendingThemePatch: ThemePatch | null = null;

export interface ApplyThemeOptions {
  animate?: boolean;
  commitStore?: () => void;
}

function clearFallbackTransitionTimers(root: HTMLElement): void {
  if (transitionTimer !== null) {
    clearTimeout(transitionTimer);
    transitionTimer = null;
  }
  if (transitionRaf !== null && typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
    window.cancelAnimationFrame(transitionRaf);
    transitionRaf = null;
  }
  root.classList.remove("theme-transitioning");
}

function cancelActiveThemeTransition(root: HTMLElement): void {
  activeTransitionToken += 1;
  hasUncommittedTransitionCallback = false;
  if (activeThemeTransition) {
    try {
      activeThemeTransition.skipTransition?.();
    } catch {}
    activeThemeTransition = null;
  }
  root.classList.remove("theme-wipe-active");
  clearFallbackTransitionTimers(root);
}

function commitThemeChange(
  get: () => ThemeState,
  set: (partial: ThemePatch) => void,
  patch: ThemePatch,
  options?: Pick<ApplyThemeOptions, "animate">
): void {
  if (typeof window === "undefined") {
    set(patch);
    return;
  }

  pendingThemePatch = { ...pendingThemePatch, ...patch };
  const effective = { ...get(), ...pendingThemePatch };

  const flushPendingPatch = () => {
    if (!pendingThemePatch) return;
    const toCommit = pendingThemePatch;
    pendingThemePatch = null;
    set(toCommit);
  };

  applyThemeToDOM(
    effective.colorMode,
    effective.accentColor,
    effective.workspaceFrame,
    effective.density,
    effective.workspaceTheme,
    {
      animate: options?.animate,
      commitStore: flushPendingPatch,
    }
  );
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

function applyCrossfadeFallback(
  root: HTMLElement,
  body: HTMLElement | null,
  resolvedMode: "light" | "dark",
  accent: AccentColor,
  frame: WorkspaceFrame,
  density: ListDensity,
  theme: WorkspaceTheme,
  rootChanged: boolean,
  bodyChanged: boolean,
  token: number,
  commitStore?: () => void
): void {
  root.classList.add("theme-transitioning");
  commitStore?.();

  if (rootChanged) {
    writeThemeAttributes(root, resolvedMode, accent, frame, density, theme, true);
  }
  if (body && bodyChanged) {
    writeThemeAttributes(body, resolvedMode, accent, frame, density, theme, false);
  }

  const scheduleRemoval = () => {
    transitionTimer = setTimeout(() => {
      if (activeTransitionToken === token) {
        root.classList.remove("theme-transitioning");
      }
      transitionTimer = null;
    }, 220);
  };

  if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
    transitionRaf = window.requestAnimationFrame(() => {
      transitionRaf = null;
      if (activeTransitionToken === token) {
        scheduleRemoval();
      }
    });
  } else {
    scheduleRemoval();
  }
}

export function applyThemeToDOM(
  mode: ColorMode,
  accent: AccentColor,
  frame: WorkspaceFrame,
  density: ListDensity,
  theme: WorkspaceTheme = DEFAULT_WORKSPACE_THEME,
  options?: ApplyThemeOptions
) {
  if (typeof document === "undefined") {
    options?.commitStore?.();
    return;
  }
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

  if (!rootChanged && !bodyChanged) {
    if (hasUncommittedTransitionCallback) {
      cancelActiveThemeTransition(root);
    }
    options?.commitStore?.();
    return;
  }

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const shouldAnimate = options?.animate === true && rootChanged && !prefersReducedMotion;

  if (!shouldAnimate) {
    if (prefersReducedMotion || hasUncommittedTransitionCallback) {
      cancelActiveThemeTransition(root);
    }
    options?.commitStore?.();
    if (rootChanged) {
      writeThemeAttributes(root, resolvedMode, accent, frame, density, theme, true);
    }
    if (body && bodyChanged) {
      writeThemeAttributes(body, resolvedMode, accent, frame, density, theme, false);
    }
    return;
  }

  cancelActiveThemeTransition(root);
  const token = activeTransitionToken;

  const startViewTransition =
    typeof document.startViewTransition === "function"
      ? document.startViewTransition.bind(document)
      : null;

  if (startViewTransition) {
    root.classList.add("theme-wipe-active");
    hasUncommittedTransitionCallback = true;

    try {
      const transition = startViewTransition(() => {
        if (activeTransitionToken !== token) return;
        hasUncommittedTransitionCallback = false;

        const applyUpdate = () => {
          options?.commitStore?.();
          if (rootChanged) {
            writeThemeAttributes(root, resolvedMode, accent, frame, density, theme, true);
          }
          if (body && bodyChanged) {
            writeThemeAttributes(body, resolvedMode, accent, frame, density, theme, false);
          }
        };

        if (options?.commitStore) {
          flushSync(applyUpdate);
        } else {
          applyUpdate();
        }
      });

      activeThemeTransition = transition ?? null;
      void transition?.ready?.catch?.(() => {});

      if (transition?.finished && typeof transition.finished.then === "function") {
        void transition.finished
          .catch(() => {})
          .finally(() => {
            if (activeTransitionToken === token) {
              activeThemeTransition = null;
              hasUncommittedTransitionCallback = false;
              root.classList.remove("theme-wipe-active");
            }
          });
      } else if (activeTransitionToken === token) {
        activeThemeTransition = null;
        hasUncommittedTransitionCallback = false;
        root.classList.remove("theme-wipe-active");
      }
      return;
    } catch {
      if (activeTransitionToken === token) {
        activeThemeTransition = null;
        hasUncommittedTransitionCallback = false;
      }
      root.classList.remove("theme-wipe-active");
    }
  }

  applyCrossfadeFallback(
    root,
    body,
    resolvedMode,
    accent,
    frame,
    density,
    theme,
    rootChanged,
    bodyChanged,
    token,
    options?.commitStore
  );
}
