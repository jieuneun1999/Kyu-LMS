"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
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

const INSTRUCTOR_NAV_ITEMS: readonly NavItem[] = [
  ...NAV_ITEMS,
  { label: "Teaching", href: "/teaching", icon: SoftBookIcon },
];

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const NAV_EASE = [0.22, 1, 0.36, 1] as const;

export function MobileNavBar({ canTeach = false }: { canTeach?: boolean }) {
  const navItems = canTeach ? INSTRUCTOR_NAV_ITEMS : NAV_ITEMS;
  const pathname = usePathname();
  const containerRef = useRef<HTMLElement | null>(null);
  const [barWidth, setBarWidth] = useState<number>(0);
  const shouldReduceMotion = useReducedMotion();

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

  const safeActiveIndex = Math.min(Math.max(activeIndex, 0), navItems.length - 1);

  // Measure container width synchronously before paint and on resize
  useIsomorphicLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (containerRef.current) {
        setBarWidth(containerRef.current.clientWidth);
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

  const tabWidth = barWidth > 0 ? barWidth / navItems.length : 0;
  const svgWidth = barWidth * 3;
  const x0 = barWidth * 1.5;
  const cutoutTranslateX = (safeActiveIndex + 0.5) * tabWidth - x0;

  const navTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.32, ease: NAV_EASE };
  const labelTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.16, ease: NAV_EASE };

  return (
    <nav
      ref={containerRef}
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-[calc(0.875rem+env(safe-area-inset-bottom))] left-3 right-3 sm:left-4 sm:right-4 md:hidden z-50 h-16 select-none flex items-center"
    >
      {/* Synchronized Curved-Cutout SVG Layer (z-0) */}
      {barWidth > 0 ? (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-0 z-0 overflow-hidden rounded-[22px] pointer-events-none"
            style={{ filter: "drop-shadow(0 8px 20px rgba(15, 23, 42, 0.10))" }}
          >
            <motion.div
              initial={false}
              animate={{ x: cutoutTranslateX }}
              transition={navTransition}
              className="h-full will-change-transform"
              style={{ width: svgWidth }}
            >
              <svg
                width={svgWidth}
                height={64}
                viewBox={`0 0 ${svgWidth} 64`}
                fill="none"
                className="block"
              >
                <path
                  d={`M 0 0 L ${x0 - 48} 0 C ${x0 - 30} 0, ${x0 - 28} 34, ${x0} 34 C ${x0 + 28} 34, ${x0 + 30} 0, ${x0 + 48} 0 L ${svgWidth} 0 L ${svgWidth} 64 L 0 64 Z`}
                  fill="var(--surface)"
                />
                <path
                  d={`M 0 0.5 L ${x0 - 48} 0.5 C ${x0 - 30} 0.5, ${x0 - 28} 34.5, ${x0} 34.5 C ${x0 + 28} 34.5, ${x0 + 30} 0.5, ${x0 + 48} 0.5 L ${svgWidth} 0.5`}
                  stroke="var(--border)"
                  strokeWidth="1"
                />
              </svg>
            </motion.div>
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 z-0 rounded-[22px] border-x border-b border-border/50 pointer-events-none"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 rounded-[22px] bg-surface border border-border/50 pointer-events-none"
        />
      )}

      {/* Synchronized Raised Active Indicator Bubble (z-10) */}
      <motion.div
        initial={false}
        className="absolute top-0 left-0 h-full pointer-events-none z-10 will-change-transform"
        style={{ width: `${100 / navItems.length}%` }}
        animate={{
          x: tabWidth > 0 ? safeActiveIndex * tabWidth : `${safeActiveIndex * 100}%`,
        }}
        transition={navTransition}
      >
        <div className="w-[52px] h-[52px] rounded-full absolute -top-[22px] left-1/2 -translate-x-1/2 bg-primary shadow-lg shadow-primary/35 transition-colors duration-300">
          <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />
        </div>
      </motion.div>

      {/* Navigation Tab Items (z-20) */}
      <div className="flex w-full h-full relative z-20">
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          const isActive = idx === safeActiveIndex;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setActiveIndex(idx)}
              className="group flex-1 relative flex items-center justify-center h-full cursor-pointer rounded-[22px] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
            >
              <motion.div
                initial={false}
                animate={{ y: isActive ? -28 : 0 }}
                transition={navTransition}
                className={cn(
                  "flex items-center justify-center will-change-transform transition-colors duration-200",
                  isActive
                    ? "text-primary-text"
                    : "text-textTertiary group-hover:text-textSecondary"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
              </motion.div>

              <motion.span
                initial={false}
                animate={{
                  opacity: isActive ? 1 : 0,
                  y: isActive ? 0 : 4,
                }}
                transition={labelTransition}
                className={cn(
                  "absolute bottom-1.5 font-bold text-primary tracking-tight pointer-events-none select-none",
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
