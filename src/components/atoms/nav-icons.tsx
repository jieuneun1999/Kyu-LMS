/**
 * Official Phosphor Icons — Fill variant (https://github.com/phosphor-icons/core)
 * MIT License — Copyright (c) 2023 Phosphor Icons
 * Vendored selectively to avoid adding a full icon package dependency for navigation & account controls.
 */

import type * as React from "react";
import { cn } from "@/lib/utils";

function PhosphorFillIcon({
  d,
  className,
  ...props
}: React.SVGProps<SVGSVGElement> & { d: string }) {
  return (
    <svg
      viewBox="0 0 256 256"
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none", className)}
      {...props}
    >
      <path d={d} />
    </svg>
  );
}

/** Phosphor `house-fill` navigation icon. */
export function NavHomeIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z"
      className={cn("group-hover:scale-105", className)}
      {...props}
    />
  );
}

/** Phosphor `check-square-fill` navigation icon. */
export function NavWorkIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Zm-34.34,77.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z"
      className={cn("group-hover:scale-105", className)}
      {...props}
    />
  );
}

/** Phosphor `folder-simple-fill` navigation icon. */
export function NavCoursesIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M232,88V200.89A15.13,15.13,0,0,1,216.89,216H40a16,16,0,0,1-16-16V64A16,16,0,0,1,40,48H93.33a16.12,16.12,0,0,1,9.6,3.2L130.67,72H216A16,16,0,0,1,232,88Z"
      className={cn("group-hover:scale-105", className)}
      {...props}
    />
  );
}

/** Phosphor `book-open-fill` navigation icon. */
export function NavTeachingIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M240,56V200a8,8,0,0,1-8,8H160a24,24,0,0,0-24,23.94,7.9,7.9,0,0,1-5.12,7.55A8,8,0,0,1,120,232a24,24,0,0,0-24-24H24a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8H88a32,32,0,0,1,32,32v87.73a8.17,8.17,0,0,0,7.47,8.25,8,8,0,0,0,8.53-8V80a32,32,0,0,1,32-32h64A8,8,0,0,1,240,56Z"
      className={cn("group-hover:scale-105", className)}
      {...props}
    />
  );
}

/** Phosphor `clipboard-text-fill` navigation icon for Submissions monitoring. */
export function NavSubmissionsIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M200,32H163.74a47.92,47.92,0,0,0-71.48,0H56A16,16,0,0,0,40,48V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm-72,0a32,32,0,0,1,32,32H96A32,32,0,0,1,128,32Zm32,128H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Z"
      className={cn("group-hover:scale-105", className)}
      {...props}
    />
  );
}

/** Phosphor `calendar-fill` navigation icon for Teacher Calendar. */
export function NavCalendarIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM48,80V48H72v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80Z"
      className={cn("group-hover:scale-105", className)}
      {...props}
    />
  );
}

/** Phosphor `sun-fill` theme icon. */
export function NavSunIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm8,24a64,64,0,1,0,64,64A64.07,64.07,0,0,0,128,64ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z"
      className={cn("duration-300 group-hover:rotate-45 group-hover:scale-110", className)}
      {...props}
    />
  );
}

/** Phosphor `moon-fill` theme icon. */
export function NavMoonIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M235.54,150.21a104.84,104.84,0,0,1-37,52.91A104,104,0,0,1,32,120,103.09,103.09,0,0,1,52.88,57.48a104.84,104.84,0,0,1,52.91-37,8,8,0,0,1,10,10,88.08,88.08,0,0,0,109.8,109.8,8,8,0,0,1,10,10Z"
      className={cn("duration-300 group-hover:-rotate-12 group-hover:scale-105", className)}
      {...props}
    />
  );
}

/** Phosphor `gear-fill` rounded solid eight-tooth settings icon. */
export function NavSettingsIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M216,130.16q.06-2.16,0-4.32l14.92-18.64a8,8,0,0,0,1.48-7.06,107.6,107.6,0,0,0-10.88-26.25,8,8,0,0,0-6-3.93l-23.72-2.64q-1.48-1.56-3-3L186,40.54a8,8,0,0,0-3.94-6,107.29,107.29,0,0,0-26.25-10.86,8,8,0,0,0-7.06,1.48L130.16,40Q128,40,125.84,40L107.2,25.11a8,8,0,0,0-7.06-1.48A107.6,107.6,0,0,0,73.89,34.51a8,8,0,0,0-3.93,6L67.32,64.27q-1.56,1.49-3,3L40.54,70a8,8,0,0,0-6,3.94,107.71,107.71,0,0,0-10.87,26.25,8,8,0,0,0,1.49,7.06L40,125.84Q40,128,40,130.16L25.11,148.8a8,8,0,0,0-1.48,7.06,107.6,107.6,0,0,0,10.88,26.25,8,8,0,0,0,6,3.93l23.72,2.64q1.49,1.56,3,3L70,215.46a8,8,0,0,0,3.94,6,107.71,107.71,0,0,0,26.25,10.87,8,8,0,0,0,7.06-1.49L125.84,216q2.16.06,4.32,0l18.64,14.92a8,8,0,0,0,7.06,1.48,107.21,107.21,0,0,0,26.25-10.88,8,8,0,0,0,3.93-6l2.64-23.72q1.56-1.48,3-3L215.46,186a8,8,0,0,0,6-3.94,107.71,107.71,0,0,0,10.87-26.25,8,8,0,0,0-1.49-7.06ZM128,168a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z"
      className={cn("duration-300 group-hover:rotate-45", className)}
      {...props}
    />
  );
}

/** Phosphor `sign-out-fill` account action icon. */
export function NavSignOutIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <PhosphorFillIcon
      d="M120,216a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V40a8,8,0,0,1,8-8h64a8,8,0,0,1,0,16H56V208h56A8,8,0,0,1,120,216Zm109.66-93.66-40-40A8,8,0,0,0,176,88v32H112a8,8,0,0,0,0,16h64v32a8,8,0,0,0,13.66,5.66l40-40A8,8,0,0,0,229.66,122.34Z"
      className={cn("group-hover:translate-x-0.5", className)}
      {...props}
    />
  );
}
