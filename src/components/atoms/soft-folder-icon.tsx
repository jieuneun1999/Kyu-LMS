import React from "react";
import { cn } from "@/lib/utils";

interface SoftFolderIconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  open?: boolean;
}

export function SoftFolderIcon({
  className,
  open = false,
  ...props
}: SoftFolderIconProps) {
  if (open) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("shrink-0", className)}
        {...props}
      >
        {/* Back Tab */}
        <path
          d="M3 7C3 5.34 4.34 4 6 4H9.2C10.05 4 10.86 4.36 11.42 4.98L12.58 6.27C13.14 6.89 13.95 7.25 14.8 7.25H18C19.66 7.25 21 8.59 21 10.25V11H3V7Z"
          fillOpacity="0.4"
        />
        {/* Front Open Flap */}
        <path
          d="M2.2 12C2.04 12 1.92 12.15 1.95 12.31L2.85 18.61C2.99 19.58 3.82 20.3 4.8 20.3H19.2C20.18 20.3 21.01 19.58 21.15 18.61L22.05 12.31C22.08 12.15 21.96 12 21.8 12H2.2Z"
          fillOpacity="0.85"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      {/* Rounded Distinct Top-Tab Physical Folder Silhouette */}
      <path
        d="M3 6.75C3 5.23 4.23 4 5.75 4H8.8C9.53 4 10.23 4.29 10.74 4.81L11.86 5.94C12.37 6.46 13.07 6.75 13.8 6.75H18.25C19.77 6.75 21 7.98 21 9.5V16.75C21 18.27 19.77 19.5 18.25 19.5H5.75C4.23 19.5 3 18.27 3 16.75V6.75Z"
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

export function SoftFolderOpenIcon(props: SoftFolderIconProps) {
  return <SoftFolderIcon open {...props} />;
}
