import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Simulated Microsoft Teams — Kyu practice environment",
  description: "Independent Teams-style simulated LMS for the Kyu capstone demo. Not Microsoft Teams.",
  robots: { index: false, follow: false },
};

const themeInit = `(function(){try{var p=localStorage.getItem('cb-theme')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');document.documentElement.setAttribute('data-theme-pref',p)}catch(e){document.documentElement.setAttribute('data-theme','light')}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className={inter.className} style={{ fontFamily: `${inter.style.fontFamily}, system-ui, -apple-system, "Segoe UI", sans-serif` }}>
        {children}
      </body>
    </html>
  );
}
