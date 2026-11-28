"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
} from "framer-motion";
import {
  NavHomeIcon,
  NavWorkIcon,
  NavCoursesIcon,
  NavSettingsIcon,
  NavCalendarIcon,
} from "@/components/atoms";
import { AccountPopover } from "@/components/molecules";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Home", href: "/home", icon: NavHomeIcon },
  { label: "My Work", href: "/work", icon: NavWorkIcon },
  { label: "Courses", href: "/courses", icon: NavCoursesIcon },
  { label: "Settings", href: "/settings", icon: NavSettingsIcon },
] as const;

export const TEACHER_NAV_ITEMS: readonly NavItem[] = [
  { label: "Home", href: "/teacher", icon: NavHomeIcon },
  { label: "My Classes", href: "/teacher/classes", icon: NavCoursesIcon },
  { label: "Calendar", href: "/teacher/calendar", icon: NavCalendarIcon },
  { label: "Settings", href: "/settings", icon: NavSettingsIcon },
] as const;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Motion timing & easing specifications
const NAV_EASE = [0.22, 1, 0.36, 1] as const;
const INDICATOR_DURATION = 0.42;
const ICON_ELEVATION_DURATION = 0.36;

// Geometry constants for G1-tangent circular-arc cutout
const NAV_HEIGHT = 60;
const BAR_RADIUS = 22;
const BAR_PADDING_X = 10; // Matches px-2.5 on tab row
const INDICATOR_SIZE = 50; // Bubble diameter (radius 25px)
const INDICATOR_TOP_OFFSET = -21; // Center sits at y = 4px

const SHOULDER_RADIUS = 11;
const CRADLE_RADIUS = 30.5; // 25px indicator radius + 5.5px uniform gap
const SHOULDER_X = 40.91; // sqrt((30.5 + 11)^2 - (11 - 4)^2)
const TANGENT_X = 30.06; // SHOULDER_X * 30.5 / 41.5
const TANGENT_Y = 9.14; // 4 + 7 * 30.5 / 41.5

function matchesHref(path: string, href: string): boolean {
  if (href === "/home") {
    return path === "/home" || path === "/";
  }
  if (href === "/teacher") {
    return path === "/teacher";
  }
  return path === href || path.startsWith(`${href}/`);
}

function subscribeReducedMotion(onStoreChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

export function MobileNavBar({
  canTeach = false,
  hasStudentCourses = true,
}: {
  canTeach?: boolean;
  hasStudentCourses?: boolean;
}) {
  const pathname = usePathname();
  const inTeacherWorkspace =
    canTeach &&
    (pathname === "/teacher" || pathname.startsWith("/teacher/") || !hasStudentCourses);
  const navItems = inTeacherWorkspace ? TEACHER_NAV_ITEMS : NAV_ITEMS;
  const rawUid = useId();
  const uid = rawUid.replace(/:/g, "");
  const pillClipId = `kyu-mob-nav-clip-${uid}`;
  const cutoutMaskId = `kyu-mob-nav-mask-${uid}`;

  const containerRef = useRef<HTMLElement | null>(null);
  const maskGroupRef = useRef<SVGGElement | null>(null);
  const [barWidth, setBarWidth] = useState<number>(0);
  const framerReducedMotion = useReducedMotion();
  const mediaReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
  const shouldReduceMotion = Boolean(framerReducedMotion || mediaReducedMotion);

  const getIndexFromPath = (path: string): number => {
    const idx = navItems.findIndex((item) => matchesHref(path, item.href));
    return idx >= 0 ? idx : 0;
  };

  const routeIndex = getIndexFromPath(pathname);
  const [activeIndex, setActiveIndex] = useState<number>(routeIndex);

  const latestPathnameRef = useRef(pathname);
  const pendingRouteRef = useRef<{
    href: string;
    index: number;
    timer: ReturnType<typeof setTimeout> | null;
  } | null>(null);
  const hasMountedRef = useRef(false);
  const animControlsRef = useRef<AnimationPlaybackControls | null>(null);

  // Route-of-truth reconciliation with rapid-click protection (ignores stale intermediate routes)
  useEffect(() => {
    latestPathnameRef.current = pathname;
    const pending = pendingRouteRef.current;

    if (pending) {
      if (matchesHref(pathname, pending.href)) {
        if (pending.timer) clearTimeout(pending.timer);
        pendingRouteRef.current = null;
        setActiveIndex(routeIndex);
      }
      return;
    }

    setActiveIndex(routeIndex);
  }, [pathname, routeIndex]);

  useEffect(() => {
    return () => {
      if (pendingRouteRef.current?.timer) {
        clearTimeout(pendingRouteRef.current.timer);
      }
      animControlsRef.current?.stop();
    };
  }, []);

  const safeActiveIndex = Math.min(Math.max(activeIndex, 0), navItems.length - 1);

  // Shared animation progression & derived GPU transforms
  const activeProgress = useMotionValue(safeActiveIndex);
  const barWidthMV = useMotionValue(0);
  const tabCountMV = useMotionValue(navItems.length);

  useEffect(() => {
    tabCountMV.set(navItems.length);
  }, [navItems.length, tabCountMV]);

  const indicatorX = useTransform(
    [activeProgress, barWidthMV, tabCountMV],
    ([p, w, count]: number[]) => {
      if (w <= 0 || count <= 0) return 0;
      const innerW = w - BAR_PADDING_X * 2;
      const center = BAR_PADDING_X + (innerW / count) * (p + 0.5);
      return center - INDICATOR_SIZE / 2;
    }
  );

  const cutoutX = useTransform(
    [activeProgress, barWidthMV, tabCountMV],
    ([p, w, count]: number[]) => {
      if (w <= 0 || count <= 0) return 0;
      const innerW = w - BAR_PADDING_X * 2;
      const center = BAR_PADDING_X + (innerW / count) * (p + 0.5);
      return center - w * 1.5;
    }
  );

  // Keep SVG <mask> translation locked to cutoutX in the same frame without React re-renders
  useEffect(() => {
    const syncMask = (val: number) => {
      maskGroupRef.current?.setAttribute("transform", `translate(${val} 0)`);
    };
    syncMask(cutoutX.get());
    return cutoutX.on("change", syncMask);
  }, [cutoutX, barWidth]);

  // Measure container width synchronously before paint and on resize
  useIsomorphicLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (!containerRef.current) return;
      const nextWidth = containerRef.current.clientWidth;
      barWidthMV.set(nextWidth);
      setBarWidth(nextWidth);
      maskGroupRef.current?.setAttribute(
        "transform",
        `translate(${cutoutX.get()} 0)`
      );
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
  }, [barWidthMV, cutoutX]);

  // Drive shared activeProgress from its current animated position (interruptible)
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      activeProgress.jump(safeActiveIndex);
      return;
    }

    animControlsRef.current?.stop();

    if (shouldReduceMotion) {
      activeProgress.jump(safeActiveIndex);
      return;
    }

    animControlsRef.current = animate(activeProgress, safeActiveIndex, {
      duration: INDICATOR_DURATION,
      ease: NAV_EASE,
    });
  }, [safeActiveIndex, shouldReduceMotion, activeProgress]);

  const handleTabClick = (href: string, idx: number) => {
    if (pendingRouteRef.current?.timer) {
      clearTimeout(pendingRouteRef.current.timer);
    }
    const timer = setTimeout(() => {
      pendingRouteRef.current = null;
      setActiveIndex(getIndexFromPath(latestPathnameRef.current));
    }, 1500);
    pendingRouteRef.current = { href, index: idx, timer };
    setActiveIndex(idx);
  };

  const svgWidth = barWidth * 3;
  const x0 = barWidth * 1.5;

  const cutoutFillPath =
    barWidth > 0
      ? `M 0 0 L ${x0 - SHOULDER_X} 0 ` +
        `A ${SHOULDER_RADIUS} ${SHOULDER_RADIUS} 0 0 1 ${x0 - TANGENT_X} ${TANGENT_Y} ` +
        `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 0 ${x0 + TANGENT_X} ${TANGENT_Y} ` +
        `A ${SHOULDER_RADIUS} ${SHOULDER_RADIUS} 0 0 1 ${x0 + SHOULDER_X} 0 ` +
        `L ${svgWidth} 0 L ${svgWidth} ${NAV_HEIGHT} L 0 ${NAV_HEIGHT} Z`
      : "";

  const cutoutCurveStrokePath =
    barWidth > 0
      ? `M ${x0 - SHOULDER_X - 0.5} 0.5 ` +
        `L ${x0 - SHOULDER_X} 0.5 ` +
        `A ${SHOULDER_RADIUS} ${SHOULDER_RADIUS} 0 0 1 ${x0 - TANGENT_X} ${TANGENT_Y + 0.5} ` +
        `A ${CRADLE_RADIUS} ${CRADLE_RADIUS} 0 0 0 ${x0 + TANGENT_X} ${TANGENT_Y + 0.5} ` +
        `A ${SHOULDER_RADIUS} ${SHOULDER_RADIUS} 0 0 1 ${x0 + SHOULDER_X} 0.5 ` +
        `L ${x0 + SHOULDER_X + 0.5} 0.5`
      : "";

  return (
    <nav
      ref={containerRef}
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-[calc(0.875rem+env(safe-area-inset-bottom))] left-3 right-3 sm:left-4 sm:right-4 md:hidden z-50 h-[60px] select-none flex items-center"
    >
      {/* Unified Curved-Cutout Silhouette & Unclipped Drop Shadow Layer (z-0) */}
      {barWidth > 0 ? (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 pointer-events-none"
          style={{ filter: "var(--mobile-nav-shadow)" }}
        >
          <svg
            width={barWidth}
            height={NAV_HEIGHT}
            viewBox={`0 0 ${barWidth} ${NAV_HEIGHT}`}
            fill="none"
            className="block overflow-visible"
          >
            <defs>
              <clipPath id={pillClipId}>
                <rect
                  x="0"
                  y="0"
                  width={barWidth}
                  height={NAV_HEIGHT}
                  rx={BAR_RADIUS}
                  ry={BAR_RADIUS}
                />
              </clipPath>
              <mask id={cutoutMaskId} maskUnits="userSpaceOnUse">
                <rect x="0" y="0" width={barWidth} height={NAV_HEIGHT} fill="black" />
                <g ref={maskGroupRef}>
                  <path d={cutoutFillPath} fill="white" />
                </g>
              </mask>
            </defs>

            <g clipPath={`url(#${pillClipId})`}>
              <motion.g style={{ x: cutoutX }} className="will-change-transform">
                <path
                  d={cutoutFillPath}
                  fill="var(--mobile-nav-surface)"
                  className="transition-colors duration-200"
                />
                <path
                  d={cutoutCurveStrokePath}
                  stroke="var(--mobile-nav-border)"
                  strokeWidth="1"
                  strokeLinecap="round"
                  className="transition-colors duration-200"
                />
              </motion.g>
            </g>

            {/* Continuous pill border masked by the cutout so corners never float */}
            <rect
              x="0.5"
              y="0.5"
              width={Math.max(barWidth - 1, 0)}
              height={NAV_HEIGHT - 1}
              rx={BAR_RADIUS - 0.5}
              ry={BAR_RADIUS - 0.5}
              stroke="var(--mobile-nav-border)"
              strokeWidth="1"
              mask={`url(#${cutoutMaskId})`}
              className="transition-colors duration-200"
            />
          </svg>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 rounded-[22px] bg-mobile-nav-surface border border-mobile-nav-border pointer-events-none"
          style={{ filter: "var(--mobile-nav-shadow)" }}
        />
      )}

      {/* Synchronized Raised Circular Active Indicator Bubble (z-10) */}
      {barWidth > 0 ? (
        <motion.div
          aria-hidden="true"
          data-mobile-nav-indicator="true"
          style={{
            x: indicatorX,
            top: INDICATOR_TOP_OFFSET,
            width: INDICATOR_SIZE,
            height: INDICATOR_SIZE,
            boxShadow: "var(--mobile-nav-indicator-shadow)",
          }}
          className="pointer-events-none absolute left-0 z-10 rounded-full bg-mobile-nav-indicator will-change-transform transition-colors duration-200"
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-2.5 right-2.5 z-10"
        >
          <div
            style={{
              width: `${100 / navItems.length}%`,
              transform: `translateX(${safeActiveIndex * 100}%)`,
            }}
            className="relative h-full"
          >
            <div
              style={{
                top: INDICATOR_TOP_OFFSET,
                width: INDICATOR_SIZE,
                height: INDICATOR_SIZE,
                boxShadow: "var(--mobile-nav-indicator-shadow)",
              }}
              className="absolute left-1/2 -translate-x-1/2 rounded-full bg-mobile-nav-indicator"
            />
          </div>
        </div>
      )}

      {/* Navigation Tab Items (z-20) */}
      <div className="relative z-20 flex h-full w-full px-2.5">
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          const isActive = idx === safeActiveIndex;
          const iconContent = (
            <motion.div
              initial={false}
              animate={{ y: isActive ? -26 : 0 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: ICON_ELEVATION_DURATION, ease: NAV_EASE }
              }
              className={cn(
                "flex items-center justify-center will-change-transform transition-colors duration-[180ms] ease-out",
                isActive
                  ? "text-mobile-nav-icon-active"
                  : "text-mobile-nav-icon-inactive group-hover:text-mobile-nav-icon-hover"
              )}
            >
              <Icon className="h-[22px] w-[22px] shrink-0" />
            </motion.div>
          );

          if (item.href === "/settings") {
            return (
              <AccountPopover
                key={item.href}
                variant="mobile"
                isRouteActive={isActive}
                ariaLabel="Settings"
                triggerClassName="group w-full h-full flex items-center justify-center cursor-pointer rounded-[22px] focus:outline-none focus-visible:ring-2 focus-visible:ring-mobile-nav-indicator focus-visible:ring-offset-2 focus-visible:ring-offset-mobile-nav-surface"
                triggerContent={iconContent}
              />
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => handleTabClick(item.href, idx)}
              className="group flex-1 relative flex items-center justify-center h-full cursor-pointer rounded-[22px] focus:outline-none focus-visible:ring-2 focus-visible:ring-mobile-nav-indicator focus-visible:ring-offset-2 focus-visible:ring-offset-mobile-nav-surface"
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
            >
              {iconContent}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
