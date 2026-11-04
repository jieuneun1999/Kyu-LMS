"use client";

import React from "react";
import { cn } from "@/lib/utils";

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
 * Bespoke Soft Academic Mini-UI Preview for Light Theme.
 * Highlights: Off-white canvas (#F9FAFB), #16141e dark sidebar, #265dad active pills,
 * pure white master card container, and pastel course washes.
 */
export function SoftThemePreviewLight({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("w-full h-full rounded-xl select-none overflow-hidden", className)}
    >
      {/* Root Canvas */}
      <rect width="240" height="120" rx="10" fill="#F9FAFB" stroke="#E2E8F0" strokeWidth="1" />

      {/* Far-Left App Tray */}
      <rect x="5" y="5" width="16" height="110" rx="5" fill="#F3F4F6" stroke="#E2E8F0" strokeWidth="0.8" />
      {/* Tray Squared Buttons */}
      <rect x="8" y="9" width="10" height="10" rx="2.5" fill="#265dad" />
      <path d="M10.5 13H15.5 M10.5 15H14" stroke="#FFFFFF" strokeWidth="0.8" strokeLinecap="round" />
      <rect x="8" y="23" width="10" height="10" rx="2.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
      <circle cx="13" cy="28" r="1.5" fill="#265dad" />
      <rect x="8" y="37" width="10" height="10" rx="2.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
      <path d="M13 40V44 M11 42H15" stroke="#64748B" strokeWidth="0.8" strokeLinecap="round" />
      <rect x="8" y="101" width="10" height="10" rx="2.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
      <circle cx="13" cy="106" r="2" fill="#94A3B8" />

      {/* Floating Dark Navigation Panel (#16141e) */}
      <rect x="25" y="7" width="52" height="106" rx="6" fill="#16141e" />
      {/* Hub Brand Header */}
      <rect x="30" y="13" width="28" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.9" />
      <rect x="30" y="18" width="16" height="2" rx="1" fill="#94A3B8" />

      {/* Active "Home" Nav Pill (#265dad) */}
      <rect x="29" y="25" width="44" height="8" rx="3" fill="#265dad" />
      <rect x="33" y="28" width="3" height="2.5" rx="0.8" fill="#FFFFFF" />
      <rect x="38" y="28" width="22" height="2" rx="1" fill="#FFFFFF" />

      {/* Inactive Nav Items */}
      <rect x="33" y="38" width="3" height="2.5" rx="0.8" fill="#94A3B8" />
      <rect x="38" y="38.5" width="24" height="2" rx="1" fill="#94A3B8" />

      {/* Courses Tree View */}
      <rect x="33" y="47" width="3" height="2.5" rx="0.8" fill="#94A3B8" />
      <rect x="38" y="47.5" width="20" height="2" rx="1" fill="#94A3B8" />

      {/* Tree Branches */}
      <path d="M35 52 V72 M35 56 H39 M35 64 H39 M35 72 H39" stroke="#475569" strokeWidth="0.8" fill="none" strokeLinecap="round" />
      <circle cx="42" cy="56" r="1.3" fill="#265dad" />
      <rect x="45" y="55" width="14" height="1.8" rx="0.9" fill="#CBD5E1" />
      <circle cx="42" cy="64" r="1.3" fill="#059669" />
      <rect x="45" y="63" width="18" height="1.8" rx="0.9" fill="#CBD5E1" />
      <circle cx="42" cy="72" r="1.3" fill="#7C3AED" />
      <rect x="45" y="71" width="12" height="1.8" rx="0.9" fill="#CBD5E1" />

      {/* Demo Workspace Pill at bottom */}
      <rect x="29" y="85" width="44" height="23" rx="4" fill="#1F1D2B" stroke="#2D2B3F" strokeWidth="0.6" />
      <rect x="33" y="89" width="18" height="2" rx="1" fill="#FFFFFF" />
      <circle cx="68" cy="90" r="1.5" fill="#FB923C" />
      <rect x="33" y="99" width="36" height="5" rx="2" fill="#265dad" />

      {/* Master Content Card (Pure White with shadow-sm) */}
      <rect x="81" y="7" width="154" height="106" rx="7" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.8" />

      {/* Header Divider */}
      <line x1="81" y1="23" x2="235" y2="23" stroke="#F1F5F9" strokeWidth="0.8" />
      <rect x="87" y="13" width="26" height="3" rx="1.5" fill="#94A3B8" />
      <rect x="116" y="13" width="14" height="3" rx="1.5" fill="#334155" />
      {/* Search pill */}
      <rect x="175" y="11" width="54" height="7" rx="3.5" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="0.8" />

      {/* Title & Top Right Progress Widget */}
      <rect x="87" y="29" width="50" height="4.5" rx="2" fill="#0F172A" />
      <rect x="87" y="36" width="30" height="2.5" rx="1" fill="#64748B" />

      {/* Segmented Horizontal Progress Widget */}
      <rect x="168" y="27" width="61" height="13" rx="4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.8" />
      <rect x="171" y="34" width="55" height="2.5" rx="1.25" fill="#E2E8F0" />
      <rect x="171" y="34" width="24" height="2.5" rx="1.25" fill="#265dad" />
      <rect x="195" y="34" width="17" height="2.5" fill="#38BDF8" />
      <rect x="212" y="34" width="14" height="2.5" rx="1.25" fill="#10B981" />

      {/* Course Cards with Full Pastel Washes */}
      {/* Card 1: NET101 (Campus Blue Pastel #EFF6FF) */}
      <path
        d="M87 46 H102 L104 49 H153 C155 49 157 51 157 53 V76 C157 78 155 80 153 80 H87 C85 80 83 78 83 76 V50 C83 48 85 46 87 46 Z"
        fill="#EFF6FF"
        stroke="#BFDBFE"
        strokeWidth="0.8"
      />
      <rect x="87" y="50" width="12" height="2" rx="1" fill="#1E3A8A" />
      <rect x="87" y="58" width="54" height="3" rx="1.5" fill="#1E3A8A" />
      <rect x="87" y="64" width="40" height="2" rx="1" fill="#64748B" />
      <circle cx="88" cy="72" r="1.5" fill="#265dad" />
      <rect x="92" y="71" width="28" height="2" rx="1" fill="#1E3A8A" />

      {/* Card 2: IM201 (Teal Pastel #ECFDF5) */}
      <path
        d="M165 46 H180 L182 49 H229 C231 49 233 51 233 53 V76 C233 78 231 80 229 80 H165 C163 80 161 78 161 76 V50 C161 48 163 46 165 46 Z"
        fill="#ECFDF5"
        stroke="#A7F3D0"
        strokeWidth="0.8"
      />
      <rect x="165" y="50" width="12" height="2" rx="1" fill="#064E3B" />
      <rect x="165" y="58" width="54" height="3" rx="1.5" fill="#064E3B" />
      <rect x="165" y="64" width="40" height="2" rx="1" fill="#64748B" />
      <circle cx="166" cy="72" r="1.5" fill="#059669" />
      <rect x="170" y="71" width="28" height="2" rx="1" fill="#064E3B" />

      {/* Bottom Calendar Strip */}
      <rect x="83" y="86" width="150" height="23" rx="4" fill="#F3F4F6" stroke="#E2E8F0" strokeWidth="0.8" />
      <rect x="87" y="90" width="16" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
      <rect x="107" y="90" width="16" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
      <rect x="127" y="90" width="16" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
      <rect x="147" y="90" width="16" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
      <rect x="167" y="90" width="16" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
      <rect x="187" y="90" width="16" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
      <rect x="207" y="90" width="16" height="15" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
    </svg>
  );
}

/**
 * Bespoke Soft Academic Mini-UI Preview for Dark Theme.
 * Highlights: Deep night canvas (#0C0A12), #16141e sidebar with glowing #265dad accents,
 * deep slate master card container (#181622), and soft illuminated card elements.
 */
export function SoftThemePreviewDark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("w-full h-full rounded-xl select-none overflow-hidden", className)}
    >
      {/* Root Canvas (Night) */}
      <rect width="240" height="120" rx="10" fill="#0C0A12" stroke="#252136" strokeWidth="1" />

      {/* Far-Left App Tray */}
      <rect x="5" y="5" width="16" height="110" rx="5" fill="#14121F" stroke="#252136" strokeWidth="0.8" />
      <rect x="8" y="9" width="10" height="10" rx="2.5" fill="#265dad" />
      <path d="M10.5 13H15.5 M10.5 15H14" stroke="#FFFFFF" strokeWidth="0.8" strokeLinecap="round" />
      <rect x="8" y="23" width="10" height="10" rx="2.5" fill="#1E1B2C" stroke="#332D48" strokeWidth="0.6" />
      <circle cx="13" cy="28" r="1.5" fill="#265dad" />
      <rect x="8" y="37" width="10" height="10" rx="2.5" fill="#1E1B2C" stroke="#332D48" strokeWidth="0.6" />
      <path d="M13 40V44 M11 42H15" stroke="#8E85A8" strokeWidth="0.8" strokeLinecap="round" />
      <rect x="8" y="101" width="10" height="10" rx="2.5" fill="#1E1B2C" stroke="#332D48" strokeWidth="0.6" />
      <circle cx="13" cy="106" r="2" fill="#645C7B" />

      {/* Floating Dark Navigation Panel */}
      <rect x="25" y="7" width="52" height="106" rx="6" fill="#16141e" stroke="#2A263D" strokeWidth="0.8" />
      <rect x="30" y="13" width="28" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.9" />
      <rect x="30" y="18" width="16" height="2" rx="1" fill="#787195" />

      {/* Active Nav Pill */}
      <rect x="29" y="25" width="44" height="8" rx="3" fill="#265dad" />
      <rect x="33" y="28" width="3" height="2.5" rx="0.8" fill="#FFFFFF" />
      <rect x="38" y="28" width="22" height="2" rx="1" fill="#FFFFFF" />

      {/* Inactive Nav Items */}
      <rect x="33" y="38" width="3" height="2.5" rx="0.8" fill="#645C7B" />
      <rect x="38" y="38.5" width="24" height="2" rx="1" fill="#645C7B" />

      {/* Tree Branches */}
      <path d="M35 52 V72 M35 56 H39 M35 64 H39 M35 72 H39" stroke="#3D3754" strokeWidth="0.8" fill="none" strokeLinecap="round" />
      <circle cx="42" cy="56" r="1.3" fill="#3B82F6" />
      <rect x="45" y="55" width="14" height="1.8" rx="0.9" fill="#8E85A8" />
      <circle cx="42" cy="64" r="1.3" fill="#10B981" />
      <rect x="45" y="63" width="18" height="1.8" rx="0.9" fill="#8E85A8" />
      <circle cx="42" cy="72" r="1.3" fill="#8B5CF6" />
      <rect x="45" y="71" width="12" height="1.8" rx="0.9" fill="#8E85A8" />

      {/* Master Content Card (Dark Night Frame) */}
      <rect x="81" y="7" width="154" height="106" rx="7" fill="#181622" stroke="#2D2840" strokeWidth="0.8" />
      <line x1="81" y1="23" x2="235" y2="23" stroke="#252136" strokeWidth="0.8" />
      <rect x="87" y="13" width="26" height="3" rx="1.5" fill="#645C7B" />
      <rect x="116" y="13" width="14" height="3" rx="1.5" fill="#A59CBF" />
      <rect x="175" y="11" width="54" height="7" rx="3.5" fill="#231F33" stroke="#35304C" strokeWidth="0.8" />

      {/* Title */}
      <rect x="87" y="29" width="50" height="4.5" rx="2" fill="#F8FAFC" />
      <rect x="87" y="36" width="30" height="2.5" rx="1" fill="#787195" />

      {/* Dark Progress Widget */}
      <rect x="168" y="27" width="61" height="13" rx="4" fill="#201D2E" stroke="#332D48" strokeWidth="0.8" />
      <rect x="171" y="34" width="55" height="2.5" rx="1.25" fill="#2B263D" />
      <rect x="171" y="34" width="24" height="2.5" rx="1.25" fill="#265dad" />
      <rect x="195" y="34" width="17" height="2.5" fill="#38BDF8" />
      <rect x="212" y="34" width="14" height="2.5" rx="1.25" fill="#10B981" />

      {/* Dark Course Cards */}
      <rect x="83" y="47" width="74" height="33" rx="5" fill="#221F30" stroke="#36304C" strokeWidth="0.8" />
      <rect x="87" y="47" width="18" height="3" rx="1.5" fill="#265dad" />
      <rect x="87" y="58" width="52" height="3" rx="1.5" fill="#E2E8F0" />
      <rect x="87" y="65" width="38" height="2" rx="1" fill="#8E85A8" />

      <rect x="161" y="47" width="72" height="33" rx="5" fill="#221F30" stroke="#36304C" strokeWidth="0.8" />
      <rect x="165" y="47" width="18" height="3" rx="1.5" fill="#059669" />
      <rect x="165" y="58" width="52" height="3" rx="1.5" fill="#E2E8F0" />
      <rect x="165" y="65" width="38" height="2" rx="1" fill="#8E85A8" />

      {/* Bottom Calendar Strip */}
      <rect x="83" y="86" width="150" height="23" rx="4" fill="#201D2D" stroke="#312B44" strokeWidth="0.8" />
      <rect x="87" y="90" width="16" height="15" rx="3" fill="#262238" stroke="#36304D" strokeWidth="0.6" />
      <rect x="107" y="90" width="16" height="15" rx="3" fill="#262238" stroke="#36304D" strokeWidth="0.6" />
      <rect x="127" y="90" width="16" height="15" rx="3" fill="#262238" stroke="#36304D" strokeWidth="0.6" />
      <rect x="147" y="90" width="16" height="15" rx="3" fill="#262238" stroke="#36304D" strokeWidth="0.6" />
      <rect x="167" y="90" width="16" height="15" rx="3" fill="#262238" stroke="#36304D" strokeWidth="0.6" />
      <rect x="187" y="90" width="16" height="15" rx="3" fill="#262238" stroke="#36304D" strokeWidth="0.6" />
      <rect x="207" y="90" width="16" height="15" rx="3" fill="#262238" stroke="#36304D" strokeWidth="0.6" />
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
      <line x1="135" y1="0" x2="105" y2="120" stroke="#265dad" strokeWidth="1.8" strokeDasharray="4 3" />

      {/* Center Adaptive Badge Indicator */}
      <g transform="translate(120, 60)">
        <rect x="-18" y="-9" width="36" height="18" rx="9" fill="#265dad" stroke="#FFFFFF" strokeWidth="1.2" />
        {/* Mini Sun on Left */}
        <circle cx="-7" cy="0" r="2.8" fill="#FDE047" />
        {/* Mini Moon on Right */}
        <path d="M6 -3 A3.2 3.2 0 0 0 9 2.5 A2.8 2.8 0 1 1 6 -3 Z" fill="#FFFFFF" />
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
