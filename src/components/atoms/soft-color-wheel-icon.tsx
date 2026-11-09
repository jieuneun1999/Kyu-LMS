import React from "react";
import { cn } from "@/lib/utils";

interface SoftColorWheelIconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
}

/**
 * SoftColorWheelIcon: An authentic chromatic spectrum color wheel SVG icon.
 * Features 6 mathematically calibrated hue sectors (Red, Amber, Emerald, Cyan, Blue, Violet)
 * with micro-gap dividers and a crisp center aperture hub.
 */
export function SoftColorWheelIcon({
  className,
  ...props
}: SoftColorWheelIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      {/* 6 Chromatic Spectrum Sectors */}
      {/* Sector 1: Coral Red */}
      <path
        d="M 12.00 2.50 A 9.5 9.5 0 0 1 20.23 7.25 L 15.03 10.25 A 3.5 3.5 0 0 0 12.00 8.50 Z"
        fill="#EF4444"
        stroke="white"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      {/* Sector 2: Golden Amber */}
      <path
        d="M 20.23 7.25 A 9.5 9.5 0 0 1 20.23 16.75 L 15.03 13.75 A 3.5 3.5 0 0 0 15.03 10.25 Z"
        fill="#F59E0B"
        stroke="white"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      {/* Sector 3: Emerald Green */}
      <path
        d="M 20.23 16.75 A 9.5 9.5 0 0 1 12.00 21.50 L 12.00 15.50 A 3.5 3.5 0 0 0 15.03 13.75 Z"
        fill="#10B981"
        stroke="white"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      {/* Sector 4: Cyan Blue */}
      <path
        d="M 12.00 21.50 A 9.5 9.5 0 0 1 3.77 16.75 L 8.97 13.75 A 3.5 3.5 0 0 0 12.00 15.50 Z"
        fill="#06B6D4"
        stroke="white"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      {/* Sector 5: Royal Blue */}
      <path
        d="M 3.77 16.75 A 9.5 9.5 0 0 1 3.77 7.25 L 8.97 10.25 A 3.5 3.5 0 0 0 8.97 13.75 Z"
        fill="#3B82F6"
        stroke="white"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      {/* Sector 6: Orchid Violet */}
      <path
        d="M 3.77 7.25 A 9.5 9.5 0 0 1 12.00 2.50 L 12.00 8.50 A 3.5 3.5 0 0 0 8.97 10.25 Z"
        fill="#8B5CF6"
        stroke="white"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />

      {/* Center Hub Aperture */}
      <circle
        cx="12"
        cy="12"
        r="2.5"
        fill="white"
        stroke="rgba(0,0,0,0.1)"
        strokeWidth="0.5"
      />
    </svg>
  );
}
