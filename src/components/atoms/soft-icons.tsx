import React from "react";
import { cn } from "@/lib/utils";

interface IconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
}

/**
 * 1. SoftFolderIcon: Bespoke physical folder with distinct rounded top-tab silhouette.
 */
export function SoftFolderIcon({
  className,
  open = false,
  ...props
}: IconProps & { open?: boolean }) {
  if (open) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("shrink-0 transition-transform duration-200", className)}
        {...props}
      >
        {/* Back Tab */}
        <path
          d="M3 7C3 5.34 4.34 4 6 4H9.2C10.05 4 10.86 4.36 11.42 4.98L12.58 6.27C13.14 6.89 13.95 7.25 14.8 7.25H18C19.66 7.25 21 8.59 21 10.25V11H3V7Z"
          fill="currentColor"
          fillOpacity="0.45"
        />
        {/* Front Open Flap with gentle lift */}
        <path
          d="M2.2 12C2.04 12 1.92 12.15 1.95 12.31L2.85 18.61C2.99 19.58 3.82 20.3 4.8 20.3H19.2C20.18 20.3 21.01 19.58 21.15 18.61L22.05 12.31C22.08 12.15 21.96 12 21.8 12H2.2Z"
          fill="currentColor"
          fillOpacity="0.9"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 transition-transform duration-200", className)}
      {...props}
    >
      {/* Rounded Distinct Top-Tab Silhouette */}
      <path
        d="M3 6.75C3 5.23 4.23 4 5.75 4H8.8C9.53 4 10.23 4.29 10.74 4.81L11.86 5.94C12.37 6.46 13.07 6.75 13.8 6.75H18.25C19.77 6.75 21 7.98 21 9.5V16.75C21 18.27 19.77 19.5 18.25 19.5H5.75C4.23 19.5 3 18.27 3 16.75V6.75Z"
        fill="currentColor"
        fillOpacity="0.85"
      />
      {/* Soft Interior Crease Line for Depth */}
      <path
        d="M3 10H21"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeOpacity="0.25"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SoftFolderOpenIcon(props: IconProps) {
  return <SoftFolderIcon open {...props} />;
}

/**
 * 2. SoftSparkleIcon: Organic 4-point star with secondary accent diamond and gentle hover shimmer.
 */
export function SoftSparkleIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:rotate-6",
        className
      )}
      {...props}
    >
      {/* Primary Organic 4-Point Star */}
      <path
        d="M12 2C12 7.2 7.8 11.5 2.5 12C7.8 12.5 12 16.8 12 22C12 16.8 16.2 12.5 21.5 12C16.2 11.5 12 7.2 12 2Z"
        fillOpacity="0.9"
      />
      {/* Secondary Companion Sparkle */}
      <path
        d="M19 2.5C19 4.3 17.8 5.5 16 6C17.8 6.5 19 7.7 19 9.5C19 7.7 20.2 6.5 22 6C20.2 5.5 19 4.3 19 2.5Z"
        fillOpacity="0.6"
      />
    </svg>
  );
}

/**
 * 3. SoftPlusIcon: Friendly rounded-cap cross with smooth spin micro-interaction on hover.
 */
export function SoftPlusIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0 transition-transform duration-300 ease-out group-hover:rotate-90",
        className
      )}
      {...props}
    >
      <line x1="5" y1="12" x2="19" y2="12" />
      <line x1="12" y1="5" x2="12" y2="19" />
    </svg>
  );
}

/**
 * 4. SoftBellIcon: Curved flared bell with clapper dot and subtle tilt micro-interaction on hover.
 */
export function SoftBellIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0 transition-transform duration-300 origin-top group-hover:-rotate-12",
        className
      )}
      {...props}
    >
      {/* Top Hanger Loop */}
      <path
        d="M12 2.5C11.17 2.5 10.5 3.17 10.5 4H13.5C13.5 3.17 12.83 2.5 12 2.5Z"
        fill="currentColor"
      />
      {/* Flared Bell Body */}
      <path
        d="M18 16C16.8 14.5 16 11.5 16 8.5C16 5.5 14.2 3.5 12 3.5C9.8 3.5 8 5.5 8 8.5C8 11.5 7.2 14.5 6 16C5.5 16.6 6 17.5 6.8 17.5H17.2C18 17.5 18.5 16.6 18 16Z"
        fill="currentColor"
        fillOpacity="0.25"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bell Clapper */}
      <circle cx="12" cy="20" r="1.5" fill="currentColor" />
    </svg>
  );
}

/**
 * 5. SoftHomeIcon: Warm, rounded cottage/home with arched doorway.
 */
export function SoftHomeIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 transition-transform duration-200 group-hover:scale-105", className)}
      {...props}
    >
      {/* Roof & Walls with soft curvature */}
      <path
        d="M3.8 10.5L10.6 4.4C11.4 3.7 12.6 3.7 13.4 4.4L20.2 10.5C20.7 10.9 21 11.6 21 12.3V18.5C21 19.9 19.9 21 18.5 21H5.5C4.1 21 3 19.9 3 18.5V12.3C3 11.6 3.3 10.9 3.8 10.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.15"
      />
      {/* Arched Soft Door */}
      <path
        d="M9.5 21V16C9.5 14.6 10.6 13.5 12 13.5C13.4 13.5 14.5 14.6 14.5 16V21"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 6. SoftTaskIcon: Rounded checklist container with confident organic checkmark.
 */
export function SoftTaskIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 transition-transform duration-200 group-hover:scale-105", className)}
      {...props}
    >
      {/* Rounded Checklist Card */}
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="5"
        stroke="currentColor"
        strokeWidth="2"
        fill="currentColor"
        fillOpacity="0.12"
      />
      {/* Friendly Checkmark */}
      <path
        d="M8.2 12.3L10.8 15L15.8 9.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 7. SoftChevronDownIcon: Smooth rounded arrow caret.
 */
export function SoftChevronDownIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 transition-transform duration-200", className)}
      {...props}
    >
      <path d="M6 9L12 15L18 9" />
    </svg>
  );
}

/**
 * 8. SoftChevronsLeftIcon: Smooth double rounded chevron arrow for drawer collapse.
 */
export function SoftChevronsLeftIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M11 17L6 12L11 7" />
      <path d="M18 17L13 12L18 7" />
    </svg>
  );
}

/**
 * 9. SoftSunIcon: Radiating warm sun with rounded rays and soft core.
 */
export function SoftSunIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0 transition-transform duration-300 ease-out group-hover:rotate-45 group-hover:scale-110 motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      <circle cx="12" cy="12" r="4.5" fill="currentColor" fillOpacity="0.2" />
      <line x1="12" y1="2" x2="12" y2="4.5" />
      <line x1="12" y1="19.5" x2="12" y2="22" />
      <line x1="2" y1="12" x2="4.5" y2="12" />
      <line x1="19.5" y1="12" x2="22" y2="12" />
      <line x1="4.93" y1="4.93" x2="6.73" y2="6.73" />
      <line x1="17.27" y1="17.27" x2="19.07" y2="19.07" />
      <line x1="4.93" y1="19.07" x2="6.73" y2="17.27" />
      <line x1="17.27" y1="6.73" x2="19.07" y2="4.93" />
    </svg>
  );
}

/**
 * 10. SoftMoonIcon: Elegant crescent moon with soft inner shading.
 */
export function SoftMoonIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      fillOpacity="0.2"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0 transition-transform duration-300 ease-out group-hover:-rotate-12 group-hover:scale-105 motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" />
    </svg>
  );
}

/**
 * 11. SoftSearchIcon: Minimalist magnifying glass with soft rounded grip.
 */
export function SoftSearchIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M16.5 16.5L21 21" strokeWidth="2.6" />
    </svg>
  );
}

/**
 * 12. SoftArrowRightIcon: Refined directional arrow with rounded joins.
 */
export function SoftArrowRightIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M5 12H19" />
      <path d="M13 6L19 12L13 18" />
    </svg>
  );
}

/**
 * 13. SoftDocumentIcon: Tactile dual-layer stacked-paper graphic with course-tinted lines.
 */
export function SoftDocumentIcon({
  className,
  linePrimary = "var(--course-1-dot)",
  lineSecondary = "var(--paper-line)",
  borderColor = "transparent",
}: {
  className?: string;
  linePrimary?: string;
  lineSecondary?: string;
  borderColor?: string;
}) {
  return (
    <div
      className={cn("relative h-16 w-13 shrink-0 select-none group", className)}
      aria-hidden="true"
    >
      {/* Back Paper Sheet (Tilted ~6deg with soft elevation) */}
      <svg
        viewBox="0 0 52 64"
        style={{ fill: "var(--paper-back)" }}
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 h-full w-full rotate-6 transform transition-transform duration-300 group-hover:rotate-10 filter drop-shadow-xs"
      >
        <rect
          x="2"
          y="2"
          width="48"
          height="60"
          rx="10"
          stroke={borderColor}
          strokeWidth="1.5"
        />
      </svg>

      {/* Front Paper Sheet (Tilted ~-2deg with course-tinted horizontal lines and folded dog-ear) */}
      <svg
        viewBox="0 0 52 64"
        style={{ fill: "var(--paper)" }}
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 h-full w-full -rotate-2 transform transition-transform duration-300 group-hover:-rotate-4 filter drop-shadow-xs"
      >
        <rect
          x="2"
          y="2"
          width="48"
          height="60"
          rx="10"
          stroke={borderColor}
          strokeWidth="1.5"
        />
        {/* Soft simulated text lines */}
        <rect x="10" y="18" width="26" height="4" rx="2" style={{ fill: linePrimary }} />
        <rect x="10" y="27" width="32" height="3.5" rx="1.75" style={{ fill: lineSecondary }} />
        <rect x="10" y="35" width="22" height="3.5" rx="1.75" style={{ fill: lineSecondary }} />
        <rect x="10" y="43" width="28" height="3.5" rx="1.75" style={{ fill: lineSecondary }} />
      </svg>
    </div>
  );
}

/**
 * 14. SoftFolderTabSvg: Organically die-cut interlocking folder tab graphic.
 */
export function SoftFolderTabSvg({
  label,
  bgColor = "var(--course-1-tab)",
  borderColor = "var(--course-1-edge)",
  textColor = "var(--course-1-text)",
  className,
}: {
  label: string;
  bgColor?: string;
  borderColor?: string;
  textColor?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative z-10 -mb-[1px] inline-flex items-center rounded-t-xl px-4 py-1.5 text-xs font-bold tracking-wide border-t border-x transition-colors",
        className
      )}
      style={{
        backgroundColor: bgColor,
        borderColor: borderColor,
        color: textColor,
      }}
    >
      <span>{label}</span>
    </div>
  );
}

/**
 * 15. SoftCheckIcon: Friendly curved checkmark with rounded terminals.
 */
export function SoftCheckIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M4.5 12.5L9.5 17.5L19.5 6.5" />
    </svg>
  );
}

/**
 * 16. SoftCheckCircleIcon: Soft badge circle with curved check.
 */
export function SoftCheckCircleIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.2L10.8 15L16 9.5" />
    </svg>
  );
}

/**
 * 17. SoftCircleIcon: Soft empty circular radio/checkbox.
 */
export function SoftCircleIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="8.5" />
    </svg>
  );
}

/**
 * 18. SoftSpinnerIcon: Gentle continuous spinning loader.
 */
export function SoftSpinnerIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 animate-spin", className)}
      {...props}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="14 42"
      />
    </svg>
  );
}

/**
 * 19. SoftChevronLeftIcon: Smooth left directional navigation chevron.
 */
export function SoftChevronLeftIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M15 19L8 12L15 5" />
    </svg>
  );
}

/**
 * 19b. SoftChevronRightIcon: Smooth right directional navigation chevron.
 */
export function SoftChevronRightIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M9 5L16 12L9 19" />
    </svg>
  );
}

/**
 * 20. SoftCalendarIcon: Tactile desk calendar with rounded binding coils.
 */
export function SoftCalendarIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect x="3" y="5" width="18" height="16" rx="4" />
      <path d="M3 10H21" />
      <path d="M8 2.5V5.5" />
      <path d="M16 2.5V5.5" />
      <circle cx="8" cy="14" r="1" fill="currentColor" />
      <circle cx="12" cy="14" r="1" fill="currentColor" />
      <circle cx="16" cy="14" r="1" fill="currentColor" />
      <circle cx="8" cy="17" r="1" fill="currentColor" />
      <circle cx="12" cy="17" r="1" fill="currentColor" />
    </svg>
  );
}

/**
 * 21. SoftListIcon: Clean academic checklist/bulleted list.
 */
export function SoftListIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M9 6H20" />
      <path d="M9 12H20" />
      <path d="M9 18H20" />
      <circle cx="4.5" cy="6" r="1.5" fill="currentColor" />
      <circle cx="4.5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="4.5" cy="18" r="1.5" fill="currentColor" />
    </svg>
  );
}

/**
 * 22. SoftBookIcon: Tactile open book with soft curved pages.
 */
export function SoftBookIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M3 18.5C5 17 8 17 12 18.5C16 17 19 17 21 18.5V5.5C19 4 16 4 12 5.5C8 4 5 4 3 5.5V18.5Z" />
      <path d="M12 5.5V18.5" />
    </svg>
  );
}

/**
 * 23. SoftExternalLinkIcon: Smooth popout indicator arrow.
 */
export function SoftExternalLinkIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M14 4H20V10" />
      <path d="M20 4L10 14" />
      <path d="M10 5H6C4.9 5 4 5.9 4 7V18C4 19.1 4.9 20 6 20H17C18.1 20 19 19.1 19 18V14" />
    </svg>
  );
}

/**
 * 24. SoftFileTextIcon: Rounded document paper with simulated text lines.
 */
export function SoftFileTextIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M14 2H6C4.9 2 4 2.9 4 4V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V8L14 2Z" />
      <path d="M14 2V8H20" />
      <path d="M8 13H16" />
      <path d="M8 17H13" />
    </svg>
  );
}

/**
 * 25. SoftDownloadIcon: Friendly download arrow onto soft base tray.
 */
export function SoftDownloadIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M12 3V15" />
      <path d="M7 10L12 15L17 10" />
      <path d="M4 19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19" />
    </svg>
  );
}

/**
 * 26. SoftLayersIcon: Softly curved layered index cards.
 */
export function SoftLayersIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M3 8L12 3L21 8L12 13L3 8Z" />
      <path d="M3 13L12 18L21 13" />
      <path d="M3 18L12 23L21 18" />
    </svg>
  );
}

/**
 * 27. SoftShieldCheckIcon: Curvature crest shield with verified checkmark.
 */
export function SoftShieldCheckIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M12 22C12 22 20 18 20 12V5L12 2L4 5V12C4 18 12 22 12 22Z" />
      <path d="M9 12L11 14L15 9.5" />
    </svg>
  );
}

/**
 * 28. SoftCloseIcon: Soft rounded close/dismiss cross.
 */
export function SoftCloseIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M6 6L18 18" />
      <path d="M18 6L6 18" />
    </svg>
  );
}

/**
 * 29. SoftClockIcon: Tactile clock dial with rounded hands.
 */
export function SoftClockIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7V12L15 14" />
    </svg>
  );
}

/**
 * 30. SoftAlertCircleIcon: Warning or notice circle with soft dot.
 */
export function SoftAlertCircleIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8V12" />
      <circle cx="12" cy="16" r="0.8" fill="currentColor" />
    </svg>
  );
}

/**
 * 31. SoftSendIcon: Tactile angled paper plane with soft fold.
 */
export function SoftSendIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M22 2L11 13" />
      <path d="M22 2L15 22L11 13L2 9L22 2Z" />
    </svg>
  );
}

/**
 * 32. SoftMailIcon: Soft envelope with rounded postal flap.
 */
export function SoftMailIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect x="3" y="4" width="18" height="16" rx="4" />
      <path d="M4 6L12 13L20 6" />
    </svg>
  );
}

/**
 * 33. SoftRotateCcwIcon: Reset/reload counter-clockwise arc.
 */
export function SoftRotateCcwIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M3 2V8H9" />
      <path d="M3.5 13C4.3 17 8 20 12.5 20C17.2 20 21 16.2 21 11.5C21 6.8 17.2 3 12.5 3C9.5 3 6.8 4.6 5.3 7" />
    </svg>
  );
}

/**
 * 34. SoftPaperclipIcon: Friendly rounded paperclip binding.
 */
export function SoftPaperclipIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M21.44 11.05L12.25 20.24C10.1 22.39 6.61 22.39 4.46 20.24C2.31 18.09 2.31 14.6 4.46 12.45L13.65 3.26C15.02 1.89 17.24 1.89 18.61 3.26C19.98 4.63 19.98 6.85 18.61 8.22L9.41 17.41C8.73 18.09 7.62 18.09 6.94 17.41C6.26 16.73 6.26 15.62 6.94 14.94L15.42 6.46" />
    </svg>
  );
}

/**
 * 35. SoftPinIcon: Tactile bulletin pushpin with rounded head and slender point.
 */
export function SoftPinIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M12 17V22" />
      <path d="M5 17H19L17 11V5H7V11L5 17Z" />
      <path d="M9 5V3H15V5" />
    </svg>
  );
}

/**
 * 36. SoftShieldAlertIcon: Security emblem shield with soft warning exclamation.
 */
export function SoftShieldAlertIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M12 22C12 22 20 18 20 12V5L12 2L4 5V12C4 18 12 22 12 22Z" />
      <path d="M12 8V12" />
      <circle cx="12" cy="16" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 37. SoftUploadCloudIcon: Soft billowy upload cloud with upward pointing arrow.
 */
export function SoftUploadCloudIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M4 16.2A5.5 5.5 0 0 1 6.5 6.5A7 7 0 0 1 18.5 8A5 5 0 0 1 19.5 17H17" />
      <path d="M12 12V21" />
      <path d="M8.5 15.5L12 12L15.5 15.5" />
    </svg>
  );
}

/**
 * 38. SoftAlertTriangleIcon: Rounded caution triangle warning indicator.
 */
export function SoftAlertTriangleIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M10.29 3.86L1.82 18A2 2 0 0 0 3.55 21H20.45A2 2 0 0 0 22.18 18L13.71 3.86A2 2 0 0 0 10.29 3.86Z" />
      <path d="M12 9V13" />
      <circle cx="12" cy="17" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 39. SoftLockIcon: Safe pad lock with arched shackle and keyhole detail.
 */
export function SoftLockIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect x="4" y="11" width="16" height="10" rx="3" />
      <path d="M7 11V7A5 5 0 0 1 17 7V11" />
      <circle cx="12" cy="15.5" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 40. SoftDotsHorizontalIcon: Subtle horizontal three-dots menu icon.
 */
export function SoftDotsHorizontalIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <circle cx="6" cy="12" r="1.75" />
      <circle cx="12" cy="12" r="1.75" />
      <circle cx="18" cy="12" r="1.75" />
    </svg>
  );
}

/**
 * 41. SoftVideoIcon: Rounded camera glyph for Google Meet lecture join actions.
 */
export function SoftVideoIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect x="3" y="6" width="12" height="12" rx="3" />
      <path d="M15 10.5l6-3.5v10l-6-3.5z" />
    </svg>
  );
}

/**
 * 42. SoftVideoOffIcon: Strikethrough camera glyph when no Meet link is posted.
 */
export function SoftVideoOffIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect x="3" y="6" width="12" height="12" rx="3" />
      <path d="M15 10.5l6-3.5v10l-6-3.5zM3 3l18 18" />
    </svg>
  );
}

/**
 * 43. SoftBookmarkIcon: Clean bookmark ribbon with optional filled state.
 */
export function SoftBookmarkIcon({
  className,
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z" />
    </svg>
  );
}

/**
 * 44. SoftCopyIcon: Dual rounded sheet copy icon for transcript passages.
 */
export function SoftCopyIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h8" />
    </svg>
  );
}

/**
 * 45. SoftLinkIcon: Rounded chain link for provenance attribution.
 */
export function SoftLinkIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </svg>
  );
}

/**
 * 46. SoftCloudSyncIcon: Rounded cloud outline opening cleanly around opposing sync arrows.
 */
export function SoftCloudSyncIcon({
  className,
  spinning = false,
  ...props
}: IconProps & { spinning?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      {/* Plump rounded cloud arch opening cleanly near the bottom center */}
      <path d="M6.2 17.2C4.1 17.2 2.5 15.6 2.5 13.6C2.5 11.8 3.8 10.3 5.5 10C6.2 7 8.9 4.8 12 4.8C15.5 4.8 18.4 7.4 18.8 10.8C20.4 11.1 21.5 12.5 21.5 14.1C21.5 15.8 20.1 17.2 18.3 17.2H17.6" />

      {/* Paired minimalist sync arcs centered in the open bottom */}
      <g
        className={cn(
          spinning && "origin-[12px_16.2px] animate-spin motion-reduce:animate-none"
        )}
      >
        <path d="M9.3 14.8A3.1 3.1 0 0 1 14.7 14.8" />
        <path d="M13.3 15.2H15.2V13.3" />
        <path d="M14.7 17.6A3.1 3.1 0 0 1 9.3 17.6" />
        <path d="M10.7 17.2H8.8V19.1" />
      </g>
    </svg>
  );
}

/**
 * 47. SoftMenuIcon: Clean three-line burger menu icon for sidebar collapse/toggle.
 */
export function SoftMenuIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
    </svg>
  );
}

/**
 * 48. SoftPencilIcon: Clean edit pencil icon with rounded joins.
 */
export function SoftPencilIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}
