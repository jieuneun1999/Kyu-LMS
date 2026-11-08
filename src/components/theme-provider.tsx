"use client";

import { useEffect } from "react";
import { useThemeStore, applyThemeToDOM } from "@/stores/theme-store";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const initTheme = useThemeStore((s) => s.initTheme);
  const colorMode = useThemeStore((s) => s.colorMode);
  const accentColor = useThemeStore((s) => s.accentColor);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const density = useThemeStore((s) => s.density);

  useEffect(() => {
    initTheme();
  }, [initTheme]);

  // Synchronize DOM attributes and .dark class whenever theme state changes
  useEffect(() => {
    applyThemeToDOM(colorMode, accentColor, workspaceFrame, density, workspaceTheme);
  }, [colorMode, accentColor, workspaceFrame, density, workspaceTheme]);

  // Listen to system dark/light changes if mode is 'system'
  useEffect(() => {
    if (colorMode !== "system") return;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      applyThemeToDOM("system", accentColor, workspaceFrame, density, workspaceTheme);
    };

    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, [colorMode, accentColor, workspaceFrame, density, workspaceTheme]);

  return <>{children}</>;
}
