import React from "react";
import { cn } from "@/lib/utils";

interface MaterialIconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
}

/**
 * 1. MaterialLabManualIcon: Bespoke Blue Document Icon for Lab Guides and Technical Manuals.
 * Features a dog-eared folded corner, technical lab guide prompt, and structured document lines.
 */
export function MaterialLabManualIcon({ className, ...props }: MaterialIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      {/* Document Sheet with Dog-Ear Fold */}
      <path
        d="M14 2.5H6.5C5.12 2.5 4 3.62 4 5V19C4 20.38 5.12 21.5 6.5 21.5H17.5C18.88 21.5 20 20.38 20 19V8.5L14 2.5Z"
        fill="#EFF6FF"
        stroke="#3B82F6"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Dog-Ear Folded Flap */}
      <path
        d="M14 2.5V8.5H20"
        fill="#DBEAFE"
        stroke="#2563EB"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Lab Terminal Prompt (>_) */}
      <path
        d="M8 12.5L10.5 14.5L8 16.5"
        stroke="#2563EB"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 16.5H16"
        stroke="#2563EB"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Header Document Line */}
      <path
        d="M8 7.5H11"
        stroke="#93C5FD"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * 2. MaterialTopologyIcon: Bespoke Green Schematic & Architecture Diagram Icon for Network Topologies.
 * Features central router node connected via structured circuit traces to host nodes.
 */
export function MaterialTopologyIcon({ className, ...props }: MaterialIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      {/* Schematic Base Frame */}
      <rect
        x="2.5"
        y="2.5"
        width="19"
        height="19"
        rx="4.5"
        fill="#ECFDF5"
        stroke="#10B981"
        strokeWidth="1.8"
      />
      {/* Central Upper Router/Switch Hub */}
      <circle
        cx="12"
        cy="7.5"
        r="2.5"
        fill="#A7F3D0"
        stroke="#059669"
        strokeWidth="1.8"
      />
      {/* Left Node */}
      <circle
        cx="7"
        cy="16.5"
        r="2"
        fill="#A7F3D0"
        stroke="#059669"
        strokeWidth="1.8"
      />
      {/* Right Node */}
      <circle
        cx="17"
        cy="16.5"
        r="2"
        fill="#A7F3D0"
        stroke="#059669"
        strokeWidth="1.8"
      />
      {/* Interconnecting Circuit/Bus Traces */}
      <path
        d="M12 10V13.5M7 13.5H17M7 13.5V14.5M17 13.5V14.5"
        stroke="#059669"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 3. MaterialSyllabusIcon: Bespoke Multi-Layered Purple Document Stack for Syllabi and Grading Rubrics.
 * Features three staggered layered sheets with the top sheet displaying a verified rubric checklist.
 */
export function MaterialSyllabusIcon({ className, ...props }: MaterialIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      {/* Back Layer Sheet */}
      <rect
        x="7.5"
        y="2.5"
        width="12.5"
        height="15.5"
        rx="2"
        fill="#F3E8FF"
        stroke="#D8B4FE"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Middle Layer Sheet */}
      <rect
        x="5.5"
        y="4.5"
        width="12.5"
        height="15.5"
        rx="2"
        fill="#FAF5FF"
        stroke="#C084FC"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Front Top Sheet */}
      <rect
        x="3.5"
        y="6.5"
        width="12.5"
        height="15.5"
        rx="2"
        fill="#FFFFFF"
        stroke="#9333EA"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Rubric Checklist Item 1 */}
      <path
        d="M6.5 10.5L7.8 11.8L10 9.5"
        stroke="#7E22CE"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 10.5H13.5"
        stroke="#A855F7"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Rubric Checklist Item 2 */}
      <path
        d="M6.5 14.5L7.8 15.8L10 13.5"
        stroke="#7E22CE"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 14.5H13.5"
        stroke="#A855F7"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Grading Scale / Criteria Bottom Bar */}
      <path
        d="M6.5 18.5H13"
        stroke="#C084FC"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
