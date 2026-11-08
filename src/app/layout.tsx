import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "QCU Academic Hub",
  description: "An organized academic home for what matters next.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      data-accent="campus-blue"
      data-frame="night"
      data-density="comfortable"
      suppressHydrationWarning
    >
      <head>
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function() {
              try {
                var mode = localStorage.getItem('qcu-theme-mode') || 'light';
                var accent = localStorage.getItem('qcu-accent-color') || 'campus-blue';
                var frame = localStorage.getItem('qcu-workspace-frame') || 'night';
                var density = localStorage.getItem('qcu-density') || 'comfortable';
                var theme = localStorage.getItem('qcu-workspace-theme') || 'blueberry-sorbet';
                var root = document.documentElement;
                var resolvedMode = mode;
                if (mode === 'system') {
                  resolvedMode = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                }
                root.setAttribute('data-theme', resolvedMode);
                root.setAttribute('data-accent', accent);
                root.setAttribute('data-frame', frame);
                root.setAttribute('data-density', density);
                root.setAttribute('data-workspace-theme', theme);
                if (resolvedMode === 'dark') {
                  root.classList.add('dark');
                } else {
                  root.classList.remove('dark');
                }
              } catch (e) {}
            })();`,
          }}
        />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
