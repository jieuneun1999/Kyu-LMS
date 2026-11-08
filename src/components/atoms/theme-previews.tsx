"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { useThemeStore } from "@/stores/theme-store";

/**
 * Animated Checkmark with smooth draw-on stroke animation.
 */
export function SoftAnimatedCheckmark({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 animate-draw-check", className)}
      {...props}
    >
      <path d="M5 12.5L9.5 17L19 7.5" />
    </svg>
  );
}

/**
 * Mini-UI preview of the active workspace theme in Light mode.
 * Scoped with data-workspace-theme so it shows light tokens even while the app is dark.
 */
export function SoftThemePreviewLight({ className }: { className?: string }) {
  const theme = useThemeStore((s) => s.workspaceTheme);
  return (
    <svg
      data-workspace-theme={theme}
      viewBox="0 0 240 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("w-full h-full rounded-xl select-none overflow-hidden", className)}
    >
      {/* Root Canvas */}
      <rect width="240" height="120" rx="10" strokeWidth="1" style={{ fill: "var(--canvas)", stroke: "var(--border)" }} />

      {/* Far-Left App Tray */}
      <rect x="5" y="5" width="16" height="110" rx="5" strokeWidth="0.8" style={{ fill: "var(--ground)", stroke: "var(--border)" }} />
      {/* Tray Squared Buttons */}
      <rect x="8" y="9" width="10" height="10" rx="2.5" style={{ fill: "var(--primary)" }} />
      <path d="M10.5 13H15.5 M10.5 15H14" strokeWidth="0.8" strokeLinecap="round" style={{ stroke: "var(--primary-text)" }} />
      <rect x="8" y="23" width="10" height="10" rx="2.5" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <circle cx="13" cy="28" r="1.5" style={{ fill: "var(--link)" }} />
      <rect x="8" y="37" width="10" height="10" rx="2.5" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <path d="M13 40V44 M11 42H15" strokeWidth="0.8" strokeLinecap="round" style={{ stroke: "var(--text-secondary)" }} />
      <rect x="8" y="101" width="10" height="10" rx="2.5" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <circle cx="13" cy="106" r="2" style={{ fill: "var(--text-tertiary)" }} />

      {/* Floating Navigation Panel */}
      <rect x="25" y="7" width="52" height="106" rx="6" style={{ fill: "var(--sidebar)" }} />
      {/* Hub Brand Header */}
      <rect x="30" y="13" width="28" height="3" rx="1.5" fillOpacity="0.9" style={{ fill: "var(--nav-text)" }} />
      <rect x="30" y="18" width="16" height="2" rx="1" style={{ fill: "var(--nav-muted)" }} />

      {/* Active "Home" Nav Pill */}
      <rect x="29" y="25" width="44" height="8" rx="3" style={{ fill: "var(--nav-active-bg)" }} />
      <rect x="33" y="28" width="3" height="2.5" rx="0.8" style={{ fill: "var(--nav-active-text)" }} />
      <rect x="38" y="28" width="22" height="2" rx="1" style={{ fill: "var(--nav-active-text)" }} />

      {/* Inactive Nav Items */}
      <rect x="33" y="38" width="3" height="2.5" rx="0.8" style={{ fill: "var(--nav-muted)" }} />
      <rect x="38" y="38.5" width="24" height="2" rx="1" style={{ fill: "var(--nav-muted)" }} />

      {/* Courses Tree View */}
      <rect x="33" y="47" width="3" height="2.5" rx="0.8" style={{ fill: "var(--nav-muted)" }} />
      <rect x="38" y="47.5" width="20" height="2" rx="1" style={{ fill: "var(--nav-muted)" }} />

      {/* Tree Branches */}
      <path d="M35 52 V72 M35 56 H39 M35 64 H39 M35 72 H39" strokeWidth="0.8" fill="none" strokeLinecap="round" style={{ stroke: "var(--nav-border)" }} />
      <circle cx="42" cy="56" r="1.3" style={{ fill: "var(--course-1-dot)" }} />
      <rect x="45" y="55" width="14" height="1.8" rx="0.9" style={{ fill: "var(--nav-faint)" }} />
      <circle cx="42" cy="64" r="1.3" style={{ fill: "var(--course-2-dot)" }} />
      <rect x="45" y="63" width="18" height="1.8" rx="0.9" style={{ fill: "var(--nav-faint)" }} />
      <circle cx="42" cy="72" r="1.3" style={{ fill: "var(--course-3-dot)" }} />
      <rect x="45" y="71" width="12" height="1.8" rx="0.9" style={{ fill: "var(--nav-faint)" }} />

      {/* Demo Workspace Pill at bottom */}
      <rect x="29" y="85" width="44" height="23" rx="4" strokeWidth="0.6" style={{ fill: "var(--nav-card-bg)", stroke: "var(--nav-border)" }} />
      <rect x="33" y="89" width="18" height="2" rx="1" style={{ fill: "var(--nav-text)" }} />
      <circle cx="68" cy="90" r="1.5" style={{ fill: "var(--nav-warn)" }} />
      <rect x="33" y="99" width="36" height="5" rx="2" style={{ fill: "var(--nav-btn)" }} />

      {/* Master Content Card (Pure White with shadow-sm) */}
      <rect x="81" y="7" width="154" height="106" rx="7" strokeWidth="0.8" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />

      {/* Header Divider */}
      <line x1="81" y1="23" x2="235" y2="23" strokeWidth="0.8" style={{ stroke: "var(--border)" }} />
      <rect x="87" y="13" width="26" height="3" rx="1.5" style={{ fill: "var(--text-tertiary)" }} />
      <rect x="116" y="13" width="14" height="3" rx="1.5" style={{ fill: "var(--text-secondary)" }} />
      {/* Search pill */}
      <rect x="175" y="11" width="54" height="7" rx="3.5" strokeWidth="0.8" style={{ fill: "var(--input-bg)", stroke: "var(--border)" }} />

      {/* Title & Top Right Progress Widget */}
      <rect x="87" y="29" width="50" height="4.5" rx="2" style={{ fill: "var(--text-primary)" }} />
      <rect x="87" y="36" width="30" height="2.5" rx="1" style={{ fill: "var(--text-secondary)" }} />

      {/* Segmented Horizontal Progress Widget */}
      <rect x="168" y="27" width="61" height="13" rx="4" strokeWidth="0.8" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="171" y="34" width="55" height="2.5" rx="1.25" style={{ fill: "var(--track-off)" }} />
      <rect x="171" y="34" width="24" height="2.5" rx="1.25" style={{ fill: "var(--primary)" }} />
      <rect x="195" y="34" width="17" height="2.5" style={{ fill: "var(--info)" }} />
      <rect x="212" y="34" width="14" height="2.5" rx="1.25" style={{ fill: "var(--done)" }} />

      {/* Course Cards with Full Pastel Washes */}
      {/* Card 1: NET101 (course slot 1) */}
      <path
        d="M87 46 H102 L104 49 H153 C155 49 157 51 157 53 V76 C157 78 155 80 153 80 H87 C85 80 83 78 83 76 V50 C83 48 85 46 87 46 Z"
       
       
        strokeWidth="0.8" style={{ fill: "var(--course-1-bg)", stroke: "var(--course-1-edge)" }} />
      <rect x="87" y="50" width="12" height="2" rx="1" style={{ fill: "var(--course-1-text)" }} />
      <rect x="87" y="58" width="54" height="3" rx="1.5" style={{ fill: "var(--course-1-text)" }} />
      <rect x="87" y="64" width="40" height="2" rx="1" style={{ fill: "var(--course-1-copy)" }} />
      <circle cx="88" cy="72" r="1.5" style={{ fill: "var(--course-1-dot)" }} />
      <rect x="92" y="71" width="28" height="2" rx="1" style={{ fill: "var(--course-1-text)" }} />

      {/* Card 2: IM201 (course slot 2) */}
      <path
        d="M165 46 H180 L182 49 H229 C231 49 233 51 233 53 V76 C233 78 231 80 229 80 H165 C163 80 161 78 161 76 V50 C161 48 163 46 165 46 Z"
       
       
        strokeWidth="0.8" style={{ fill: "var(--course-2-bg)", stroke: "var(--course-2-edge)" }} />
      <rect x="165" y="50" width="12" height="2" rx="1" style={{ fill: "var(--course-2-text)" }} />
      <rect x="165" y="58" width="54" height="3" rx="1.5" style={{ fill: "var(--course-2-text)" }} />
      <rect x="165" y="64" width="40" height="2" rx="1" style={{ fill: "var(--course-2-copy)" }} />
      <circle cx="166" cy="72" r="1.5" style={{ fill: "var(--course-2-dot)" }} />
      <rect x="170" y="71" width="28" height="2" rx="1" style={{ fill: "var(--course-2-text)" }} />

      {/* Bottom Calendar Strip */}
      <rect x="83" y="86" width="150" height="23" rx="4" strokeWidth="0.8" style={{ fill: "var(--segment-bg)", stroke: "var(--border)" }} />
      <rect x="87" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="107" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="127" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="147" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="167" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="187" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="207" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
    </svg>
  );
}

/**
 * Mini-UI preview of the active workspace theme in Dark mode (scoped .dark tokens):
 * neutral surfaces with vivid course folders and near-black text on them.
 */
export function SoftThemePreviewDark({ className }: { className?: string }) {
  const theme = useThemeStore((s) => s.workspaceTheme);
  return (
    <svg
      data-workspace-theme={theme}
      viewBox="0 0 240 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("dark w-full h-full rounded-xl select-none overflow-hidden", className)}
    >
      {/* Root Canvas (Night) */}
      <rect width="240" height="120" rx="10" strokeWidth="1" style={{ fill: "var(--canvas)", stroke: "var(--border)" }} />

      {/* Far-Left App Tray */}
      <rect x="5" y="5" width="16" height="110" rx="5" strokeWidth="0.8" style={{ fill: "var(--ground)", stroke: "var(--border)" }} />
      <rect x="8" y="9" width="10" height="10" rx="2.5" style={{ fill: "var(--primary)" }} />
      <path d="M10.5 13H15.5 M10.5 15H14" strokeWidth="0.8" strokeLinecap="round" style={{ stroke: "var(--primary-text)" }} />
      <rect x="8" y="23" width="10" height="10" rx="2.5" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--rail-border)" }} />
      <circle cx="13" cy="28" r="1.5" style={{ fill: "var(--link)" }} />
      <rect x="8" y="37" width="10" height="10" rx="2.5" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--rail-border)" }} />
      <path d="M13 40V44 M11 42H15" strokeWidth="0.8" strokeLinecap="round" style={{ stroke: "var(--text-tertiary)" }} />
      <rect x="8" y="101" width="10" height="10" rx="2.5" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--rail-border)" }} />
      <circle cx="13" cy="106" r="2" style={{ fill: "var(--text-tertiary)" }} />

      {/* Floating Dark Navigation Panel */}
      <rect x="25" y="7" width="52" height="106" rx="6" strokeWidth="0.8" style={{ fill: "var(--sidebar)", stroke: "var(--nav-border)" }} />
      <rect x="30" y="13" width="28" height="3" rx="1.5" fillOpacity="0.9" style={{ fill: "var(--nav-text)" }} />
      <rect x="30" y="18" width="16" height="2" rx="1" style={{ fill: "var(--nav-muted)" }} />

      {/* Active Nav Pill */}
      <rect x="29" y="25" width="44" height="8" rx="3" style={{ fill: "var(--nav-active-bg)" }} />
      <rect x="33" y="28" width="3" height="2.5" rx="0.8" style={{ fill: "var(--nav-active-text)" }} />
      <rect x="38" y="28" width="22" height="2" rx="1" style={{ fill: "var(--nav-active-text)" }} />

      {/* Inactive Nav Items */}
      <rect x="33" y="38" width="3" height="2.5" rx="0.8" style={{ fill: "var(--nav-muted)" }} />
      <rect x="38" y="38.5" width="24" height="2" rx="1" style={{ fill: "var(--nav-muted)" }} />

      {/* Tree Branches */}
      <path d="M35 52 V72 M35 56 H39 M35 64 H39 M35 72 H39" strokeWidth="0.8" fill="none" strokeLinecap="round" style={{ stroke: "var(--nav-border)" }} />
      <circle cx="42" cy="56" r="1.3" style={{ fill: "var(--course-1-dot)" }} />
      <rect x="45" y="55" width="14" height="1.8" rx="0.9" style={{ fill: "var(--nav-faint)" }} />
      <circle cx="42" cy="64" r="1.3" style={{ fill: "var(--course-2-dot)" }} />
      <rect x="45" y="63" width="18" height="1.8" rx="0.9" style={{ fill: "var(--nav-faint)" }} />
      <circle cx="42" cy="72" r="1.3" style={{ fill: "var(--course-3-dot)" }} />
      <rect x="45" y="71" width="12" height="1.8" rx="0.9" style={{ fill: "var(--nav-faint)" }} />

      {/* Master Content Card (Dark Night Frame) */}
      <rect x="81" y="7" width="154" height="106" rx="7" strokeWidth="0.8" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <line x1="81" y1="23" x2="235" y2="23" strokeWidth="0.8" style={{ stroke: "var(--border)" }} />
      <rect x="87" y="13" width="26" height="3" rx="1.5" style={{ fill: "var(--text-tertiary)" }} />
      <rect x="116" y="13" width="14" height="3" rx="1.5" style={{ fill: "var(--text-secondary)" }} />
      <rect x="175" y="11" width="54" height="7" rx="3.5" strokeWidth="0.8" style={{ fill: "var(--input-bg)", stroke: "var(--border)" }} />

      {/* Title */}
      <rect x="87" y="29" width="50" height="4.5" rx="2" style={{ fill: "var(--text-primary)" }} />
      <rect x="87" y="36" width="30" height="2.5" rx="1" style={{ fill: "var(--text-secondary)" }} />

      {/* Dark Progress Widget */}
      <rect x="168" y="27" width="61" height="13" rx="4" strokeWidth="0.8" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="171" y="34" width="55" height="2.5" rx="1.25" style={{ fill: "var(--track-off)" }} />
      <rect x="171" y="34" width="24" height="2.5" rx="1.25" style={{ fill: "var(--primary)" }} />
      <rect x="195" y="34" width="17" height="2.5" style={{ fill: "var(--info)" }} />
      <rect x="212" y="34" width="14" height="2.5" rx="1.25" style={{ fill: "var(--course-2-dot)" }} />

      {/* Dark Course Cards */}
      <rect x="83" y="47" width="74" height="33" rx="5" strokeWidth="0.8" style={{ fill: "var(--course-1-bg)", stroke: "var(--course-1-edge)" }} />
      <rect x="87" y="47" width="18" height="3" rx="1.5" style={{ fill: "var(--course-1-tab)" }} />
      <rect x="87" y="58" width="52" height="3" rx="1.5" style={{ fill: "var(--course-1-title)" }} />
      <rect x="87" y="65" width="38" height="2" rx="1" style={{ fill: "var(--course-1-copy)" }} />

      <rect x="161" y="47" width="72" height="33" rx="5" strokeWidth="0.8" style={{ fill: "var(--course-2-bg)", stroke: "var(--course-2-edge)" }} />
      <rect x="165" y="47" width="18" height="3" rx="1.5" style={{ fill: "var(--course-2-tab)" }} />
      <rect x="165" y="58" width="52" height="3" rx="1.5" style={{ fill: "var(--course-2-title)" }} />
      <rect x="165" y="65" width="38" height="2" rx="1" style={{ fill: "var(--course-2-copy)" }} />

      {/* Bottom Calendar Strip */}
      <rect x="83" y="86" width="150" height="23" rx="4" strokeWidth="0.8" style={{ fill: "var(--segment-bg)", stroke: "var(--border)" }} />
      <rect x="87" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="107" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="127" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="147" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="167" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="187" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
      <rect x="207" y="90" width="16" height="15" rx="3" strokeWidth="0.6" style={{ fill: "var(--surface)", stroke: "var(--border)" }} />
    </svg>
  );
}

/**
 * Bespoke Soft Academic Mini-UI Preview for System (Day / Night Adaptive) Mode.
 * Split diagonally between Light and Dark wireframes with a dynamic center seam.
 */
export function SoftThemePreviewSystem({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("w-full h-full rounded-xl select-none overflow-hidden", className)}
    >
      <defs>
        {/* Diagonal Split Clips */}
        <clipPath id="system-split-left">
          <polygon points="0,0 135,0 105,120 0,120" />
        </clipPath>
        <clipPath id="system-split-right">
          <polygon points="135,0 240,0 240,120 105,120" />
        </clipPath>
      </defs>

      {/* Left Half: Light Preview */}
      <g clipPath="url(#system-split-left)">
        <SoftThemePreviewLight />
      </g>

      {/* Right Half: Dark Preview */}
      <g clipPath="url(#system-split-right)">
        <SoftThemePreviewDark />
      </g>

      {/* Diagonal Seam Divider Line */}
      <line x1="135" y1="0" x2="105" y2="120" strokeWidth="1.8" strokeDasharray="4 3" style={{ stroke: "var(--primary)" }} />

      {/* Center Adaptive Badge Indicator */}
      <g transform="translate(120, 60)">
        <rect x="-18" y="-9" width="36" height="18" rx="9" strokeWidth="1.2" style={{ fill: "var(--primary)", stroke: "var(--surface)" }} />
        {/* Mini Sun on Left */}
        <circle cx="-7" cy="0" r="2.8" style={{ fill: "var(--nav-warn)" }} />
        {/* Mini Moon on Right */}
        <path d="M6 -3 A3.2 3.2 0 0 0 9 2.5 A2.8 2.8 0 1 1 6 -3 Z" style={{ fill: "var(--primary-text)" }} />
      </g>
    </svg>
  );
}

/**
 * Bespoke Soft Pastel Folder Badge with Interlocking Tab geometry.
 */
export function SoftPastelFolderBadge({
  bgHex,
  borderHex,
  iconHex,
  label,
  code,
  className,
}: {
  bgHex: string;
  borderHex: string;
  iconHex: string;
  label: string;
  code: string;
  className?: string;
}) {
  return (
    <div
      style={{ backgroundColor: bgHex, borderColor: borderHex }}
      className={cn(
        "relative inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 transition-all shadow-2xs",
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ color: iconHex }}
        className="h-4 w-4 shrink-0"
      >
        <path
          d="M3 6.75C3 5.23 4.23 4 5.75 4H8.8C9.53 4 10.23 4.29 10.74 4.81L11.86 5.94C12.37 6.46 13.07 6.75 13.8 6.75H18.25C19.77 6.75 21 7.98 21 9.5V16.75C21 18.27 19.77 19.5 18.25 19.5H5.75C4.23 19.5 3 18.27 3 16.75V6.75Z"
          fill="currentColor"
          fillOpacity="0.85"
        />
        <path d="M3 10H21" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.25" strokeLinecap="round" />
      </svg>
      <span style={{ color: iconHex }} className="text-xs font-bold font-mono">
        {code}
      </span>
      <span style={{ color: iconHex }} className="text-[11px] font-medium opacity-90 truncate max-w-[120px]">
        {label}
      </span>
    </div>
  );
}
