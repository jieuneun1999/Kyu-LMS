"use client";

import { useEffect } from "react";
import { useThemeStore } from "@/stores/theme-store";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const initTheme = useThemeStore((s) => s.initTheme);
  const colorMode = useThemeStore((s) => s.colorMode);
  const accentColor = useThemeStore((s) => s.accentColor);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const density = useThemeStore((s) => s.density);

  useEffect(() => {
    initTheme();
  }, [initTheme]);

  // Listen to system dark/light changes if mode is 'system'
  useEffect(() => {
    if (colorMode !== "system") return;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => {
      const root = document.documentElement;
      const isDark = e.matches;
      root.setAttribute("data-theme", isDark ? "dark" : "light");
      if (isDark) {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
    };

    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, [colorMode]);

  return <>{children}</>;
}
