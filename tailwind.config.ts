import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        ground: "var(--ground)",
        canvas: "var(--canvas)",
        surface: "var(--surface)",
        sidebar: "var(--sidebar)",
        hero: "var(--today-hero)",
        primary: "var(--primary)",
        textPrimary: "var(--text-primary)",
        textSecondary: "var(--text-secondary)",
        textTertiary: "var(--text-tertiary)",
        border: "var(--border)",
        link: "var(--link)",
        sidebarDark: "#111827",
        primaryBlue: "#2563EB",
        dashboardBg: "var(--canvas)",
        calendarContainer: "#F3F4F6",
        net101: {
          bg: "#EFF6FF",
          text: "#1E3A8A",
        },
        infoMgmt: {
          bg: "#ECFDF5",
          text: "#064E3B",
        },
        dsa: {
          bg: "#FAF5FF",
          text: "#581C87",
        },
      },
    },
  },
  plugins: [],
};

export default config;
