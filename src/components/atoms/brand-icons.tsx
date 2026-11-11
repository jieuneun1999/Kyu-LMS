import React from "react";
import { cn } from "@/lib/utils";
import { sourceLabel } from "@/features/academic-items/provider-label";

/**
 * Official Microsoft Teams vector logo
 * Official multi-hue purple/blue Fluent design with white "T" monogram tile.
 */
export function MicrosoftTeamsLogo({ className = "w-full h-full" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 256 239"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Microsoft Teams"
      role="img"
    >
      <defs>
        <linearGradient
          id="ms-teams-gradient"
          x1="17.37%"
          y1="-6.51%"
          x2="82.63%"
          y2="106.51%"
        >
          <stop stopColor="#5A62C3" offset="0%" />
          <stop stopColor="#4D55BD" offset="50%" />
          <stop stopColor="#3940AB" offset="100%" />
        </linearGradient>
      </defs>
      <g>
        {/* Right figure body */}
        <path
          d="M178.563 89.302h66.125C250.936 89.302 256 94.367 256 100.614v60.231c0 22.96-18.613 41.573-41.573 41.573h-.197c-22.96 0-41.576-18.61-41.579-41.57v-65.634c0-3.265 2.647-5.912 5.912-5.912z"
          fill="#5059C9"
        />
        {/* Right figure head */}
        <circle cx="223.256" cy="50.605" r="26.791" fill="#5059C9" />
        {/* Left figure head */}
        <circle cx="139.907" cy="38.698" r="38.698" fill="#7B83EB" />
        {/* Center figure body */}
        <path
          d="M191.506 89.302H82.355c-6.173.153-11.056 5.276-10.913 11.449v68.697c-.862 37.044 28.445 67.785 65.488 68.692 37.043-.907 66.35-31.648 65.488-68.692v-68.697c.143-6.173-4.74-11.296-10.912-11.449z"
          fill="#7B83EB"
        />
        {/* Subtle depth shadows */}
        <path
          d="M142.884 89.302v96.268c-.03 4.415-2.705 8.381-6.787 10.062a11.16 11.16 0 01-4.108.833H76.681c-.774-1.964-1.488-3.929-2.084-5.953-2.084-6.832-3.147-13.934-3.155-21.076V100.733c-.143-6.163 4.732-11.278 10.895-11.431h60.547z"
          fill="#000000"
          opacity="0.1"
        />
        <path
          d="M136.93 89.302v102.222c0 1.411-.284 2.808-.834 4.108-1.68 4.082-5.646 6.757-10.061 6.787H79.48c-1.013-1.965-1.965-3.93-2.8-5.954-.833-2.024-1.488-3.929-2.083-5.953-2.084-6.832-3.148-13.934-3.156-21.076V100.733c-.143-6.163 4.732-11.278 10.895-11.431H136.93z"
          fill="#000000"
          opacity="0.2"
        />
        {/* Foreground badge with gradient */}
        <rect
          x="0"
          y="53.581"
          width="130.977"
          height="130.977"
          rx="10.913"
          fill="url(#ms-teams-gradient)"
        />
        {/* Monogram "T" */}
        <polygon
          points="94.208 95.125 72.388 95.125 72.388 154.541 58.487 154.541 58.487 95.125 36.769 95.125 36.769 83.599 94.208 83.599"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
}

/**
 * Official Google Classroom vector logo
 * Official yellow-framed chalkboard with green board, white chalk teacher, and green students.
 */
export function GoogleClassroomLogo({ className = "w-full h-full" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 578.9 500"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Google Classroom"
      role="img"
    >
      <g>
        {/* Green chalkboard surface */}
        <path fill="#0F9D58" d="M52.6 52.6h473.7v394.7H52.6V52.6z" />

        {/* Student chalk figures */}
        <path
          fill="#57BB8A"
          d="M394.7 263.2c16.4 0 29.6-13.3 29.6-29.6s-13.3-29.6-29.6-29.6-29.6 13.3-29.6 29.6 13.2 29.6 29.6 29.6zm0 19.7c-31.7 0-65.8 16.8-65.8 37.6v21.6h131.6v-21.6c0-20.8-34.1-37.6-65.8-37.6zm-210.5-19.7c16.4 0 29.6-13.3 29.6-29.6s-13.3-29.6-29.6-29.6-29.6 13.3-29.6 29.6 13.3 29.6 29.6 29.6zm0 19.7c-31.7 0-65.8 16.8-65.8 37.6v21.6h65.8v-21.6c0-20.8-34.1-37.6-65.8-37.6z"
        />

        {/* Teacher chalk figure */}
        <path
          fill="#F7F7F7"
          d="M289.5 236.8c21.8 0 39.5-17.7 39.4-39.5 0-21.8-17.7-39.5-39.5-39.4-21.8 0-39.4 17.7-39.4 39.5 0 21.8 17.6 39.4 39.5 39.4zm0 26.4c-44.4 0-92.1 23.6-92.1 52.6v26.3h184.2v-26.3c0-29-47.7-52.6-92.1-52.6z"
        />

        {/* Chalk / Eraser shelf */}
        <path fill="#F1F1F1" d="M342.1 421.1h118.4v26.3H342.1v-26.3z" />

        {/* Yellow chalkboard wooden frame */}
        <path
          fill="#F4B400"
          d="M539.5 0h-500C17.7 0 0 17.7 0 39.5v421.1C0 482.3 17.7 500 39.5 500h500c21.8 0 39.5-17.7 39.5-39.5V39.5C578.9 17.7 561.3 0 539.5 0zM526.3 447.4H52.6V52.6h473.7v394.8z"
        />

        {/* Frame lighting effects */}
        <path
          opacity="0.2"
          fill="#FFFFFF"
          d="M539.5 0h-500C17.7 0 0 17.7 0 39.5v3.3C0 21 17.7 3.3 39.5 3.3h500c21.8 0 39.5 17.7 39.5 39.5v-3.3C578.9 17.7 561.3 0 539.5 0z"
        />
        <path
          opacity="0.2"
          fill="#BF360C"
          d="M539.5 496.7h-500C17.7 496.7 0 479 0 457.2v3.3C0 482.3 17.7 500 39.5 500h500c21.8 0 39.5-17.7 39.5-39.5v-3.3c-2.3 21.8-19.9 39.5-41.7 39.5z"
        />
      </g>
    </svg>
  );
}

/**
 * Clean bespoke icon for Personal Tasks
 * Soft academic clipboard checklist icon in refined slate tones.
 */
export function PersonalTaskIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-label="Personal Task"
      role="img"
    >
      <rect
        x="3.5"
        y="4.5"
        width="17"
        height="16"
        rx="3"
        fill="#F8FAFC"
        stroke="#64748B"
        strokeWidth="1.5"
      />
      {/* Top clip */}
      <path
        d="M8.5 3.2h7a1 1 0 0 1 1 1v1.3H7.5V4.2a1 1 0 0 1 1-1z"
        fill="#CBD5E1"
        stroke="#475569"
        strokeWidth="1.2"
      />
      {/* Checkmark */}
      <path
        d="m8 12.5 2.5 2.5 5.5-5.5"
        stroke="#334155"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export interface SourceBrandBadgeProps {
  source: "google_classroom" | "microsoft_teams" | "personal" | string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

/**
 * Unified Micro-Container for Data Sources
 * Houses official brightly-colored logos in a refined academic card wrapper:
 * bg-white, rounded-lg, border border-slate-200/80 (or border-gray-100), and soft shadow-2xs.
 */
export function SourceBrandBadge({
  source,
  size = "md",
  className,
}: SourceBrandBadgeProps) {
  const sizeClasses = {
    xs: "w-5 h-5 rounded-md p-0.5",
    sm: "w-6 h-6 rounded-md p-1",
    md: "w-8 h-8 rounded-lg p-1.5",
    lg: "w-9 h-9 rounded-xl p-2",
  }[size];

  const sourceName = source === "personal" ? "Personal Task" : sourceLabel(source, "Personal Task");

  return (
    <div
      className={cn(
        "flex items-center justify-center shrink-0 bg-white border border-slate-200/80 shadow-2xs transition-shadow select-none",
        sizeClasses,
        className
      )}
      title={sourceName}
      aria-label={sourceName}
    >
      {source === "google_classroom" && (
        <GoogleClassroomLogo className="w-full h-full object-contain" />
      )}
      {source === "microsoft_teams" && (
        <MicrosoftTeamsLogo className="w-full h-full object-contain" />
      )}
      {source === "simulated_lms" && <SimulatedLmsIcon className="w-full h-full object-contain" />}
      {source !== "google_classroom" && source !== "microsoft_teams" && source !== "simulated_lms" && (
        <PersonalTaskIcon className="w-full h-full object-contain" />
      )}
    </div>
  );
}

/** Neutral monogram for the synthetic CourseBridge provider. Deliberately unlike any vendor mark. */
export function SimulatedLmsIcon({ className = "w-full h-full" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} role="img" aria-label="Teams-style Simulated LMS">
      <rect x="2" y="2" width="20" height="20" rx="5" fill="#475569" />
      <path d="M8 8.5h5a2.5 2.5 0 0 1 0 5H8zm0 5h5.5a2.5 2.5 0 0 1 0 5H8z" fill="none" stroke="#f8fafc" strokeWidth="1.6" strokeLinejoin="round" transform="translate(0 -2)" />
    </svg>
  );
}
