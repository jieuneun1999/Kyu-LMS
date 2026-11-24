"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  SoftHomeIcon,
  SoftTaskIcon,
  SoftFolderIcon,
  SoftBookIcon,
} from "@/components/atoms";
import { Settings } from "lucide-react";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Home", href: "/home", icon: SoftHomeIcon },
  { label: "My Work", href: "/work", icon: SoftTaskIcon },
  { label: "Courses", href: "/courses", icon: SoftFolderIcon },
  { label: "Settings", href: "/settings", icon: Settings },
] as const;
const INSTRUCTOR_NAV_ITEMS: readonly NavItem[] = [...NAV_ITEMS, { label: "Teaching", href: "/teaching", icon: SoftBookIcon }];

export function MobileNavBar({ canTeach = false }: { canTeach?: boolean }) {
  const navItems = canTeach ? INSTRUCTOR_NAV_ITEMS : NAV_ITEMS;
  const pathname = usePathname();
  const containerRef = useRef<HTMLElement | null>(null);
  const [tabWidth, setTabWidth] = useState<number>(0);

  // Derive active index based on current pathname
  const getIndexFromPath = (path: string): number => {
    const idx = navItems.findIndex((item) => {
      if (item.href === "/home") {
        return path === "/home" || path === "/";
      }
      return path.startsWith(item.href);
    });
    return idx >= 0 ? idx : 0;
  };

  const targetIndex = getIndexFromPath(pathname);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const [activeIndex, setActiveIndex] = useState<number>(targetIndex);

  // Sync active index whenever pathname changes without effect-driven cascading renders
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setActiveIndex(targetIndex);
  }

  // Dynamically measure individual tab width for spring translation
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (containerRef.current) {
        setTabWidth(containerRef.current.clientWidth / navItems.length);
      }
    };

    updateWidth();
    window.addEventListener("resize", updateWidth);
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateWidth) : null;
    observer?.observe(el);

    return () => {
      window.removeEventListener("resize", updateWidth);
      observer?.disconnect();
    };
  }, [navItems.length]);

  const ActiveIcon = navItems[activeIndex]?.icon ?? navItems[0].icon;

  return (
    <nav
      ref={containerRef}
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-3 right-3 sm:left-4 sm:right-4 md:hidden z-50 rounded-full bg-surface shadow-[0_8px_32px_rgba(0,0,0,0.08)] border border-border/40 transition-colors duration-300 select-none flex items-center h-16"
    >
      {/* ============================================================== */}
      {/* Phase 3: Sliding Active Bubble & Canvas Cutout Ring (Framer)   */}
      {/* ============================================================== */}
      <motion.div
        className="absolute top-0 left-0 h-full pointer-events-none z-10"
        style={{ width: `${100 / navItems.length}%` }}
        animate={{
          x: tabWidth > 0 ? activeIndex * tabWidth : `${activeIndex * 100}%`,
        }}
        transition={{
          type: "spring",
          stiffness: 350,
          damping: 28,
        }}
      >
        {/* Phase 2: Perfect Icon Centering & Phase 3: Ring Negation Cutout */}
        <div className="flex items-center justify-center w-14 h-14 rounded-full absolute -top-5 left-1/2 -translate-x-1/2 bg-primary shadow-lg shadow-primary/30 ring-4 ring-[var(--canvas)] transition-colors duration-300">
          {/* Subtle radial sheen highlight */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />

          {/* Centered Active Icon */}
          <motion.div
            key={activeIndex}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="flex items-center justify-center m-0 p-0"
          >
            <ActiveIcon className="h-6 w-6 text-white shrink-0 block m-0 p-0" />
          </motion.div>
        </div>
      </motion.div>

      {/* ============================================================== */}
      {/* Navigation Tab Items                                           */}
      {/* ============================================================== */}
      <div className="flex w-full h-full relative z-20">
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          const isActive = idx === activeIndex;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setActiveIndex(idx)}
              className="flex-1 flex flex-col justify-center items-center relative h-full py-1 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
            >
              {/* Inactive Icon: Visible when not active, scales/fades smoothly when active */}
              <motion.div
                animate={{
                  opacity: isActive ? 0 : 1,
                  scale: isActive ? 0.8 : 1,
                }}
                transition={{
                  duration: 0.2,
                }}
                className={cn(
                  "flex items-center justify-center text-textTertiary hover:text-textSecondary transition-colors",
                  isActive && "pointer-events-none"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
              </motion.div>

              {/* Text Label Sliding & Fade Animation */}
              <motion.span
                animate={{
                  opacity: isActive ? 1 : 0,
                  y: isActive ? 14 : 22,
                  scale: isActive ? 1 : 0.85,
                }}
                transition={{
                  type: "spring",
                  stiffness: 350,
                  damping: 28,
                }}
                className={cn(
                  "absolute font-bold text-primary tracking-tight pointer-events-none select-none",
                  navItems.length >= 5 ? "text-[10px] whitespace-nowrap" : "text-[11px]"
                )}
              >
                {item.label}
              </motion.span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
