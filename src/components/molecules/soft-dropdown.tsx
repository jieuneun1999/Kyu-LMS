"use client";

import React, { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { SoftChevronDownIcon, SoftAnimatedCheckmark } from "@/components/atoms";

export interface DropdownOption {
  value: string;
  label: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
}

interface SoftDropdownProps {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  prefix?: string;
  className?: string;
  menuClassName?: string;
  containerClassName?: string;
  fullWidth?: boolean;
  variant?: "default" | "ghost";
}

export function SoftDropdown({
  label,
  value,
  options,
  onChange,
  prefix,
  className,
  menuClassName,
  containerClassName,
  fullWidth = false,
  variant = "default",
}: SoftDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative text-left",
        fullWidth ? "w-full block" : "inline-block",
        containerClassName
      )}
    >
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={label}
        className={cn(
          variant === "ghost"
            ? "group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm sm:text-base font-semibold text-textPrimary hover:bg-button-secondary/70 transition-all duration-150 cursor-pointer focus:outline-hidden"
            : "group flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-textSecondary shadow-2xs hover:border-divider-dash hover:bg-canvas/60 focus:outline-hidden transition-all duration-200 cursor-pointer",
          fullWidth && "w-full py-2.5",
          isOpen && (variant === "ghost" ? "bg-button-secondary/80" : "border-primary ring-2 ring-primary/15 shadow-xs bg-canvas/40"),
          className
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          {prefix && (
            <span className="text-textSecondary font-medium select-none">{prefix}</span>
          )}
          {selectedOption?.badge}
          {selectedOption?.icon}
          <span
            className={cn(
              "truncate font-medium sm:font-semibold",
              variant === "ghost" ? "text-textPrimary text-sm sm:text-base" : "text-textPrimary"
            )}
          >
            {selectedOption?.label || value}
          </span>
        </div>

        {/* Smoothly Rotating Chevron Icon */}
        <SoftChevronDownIcon
          className={cn(
            "h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-out",
            isOpen
              ? "rotate-180 text-link"
              : variant === "ghost"
              ? "rotate-0 text-textSecondary group-hover:text-textPrimary"
              : "rotate-0 text-textTertiary group-hover:text-textSecondary"
          )}
        />
      </button>

      {/* Dropdown Menu Container with Hardware-Accelerated Scale & Fade Animation */}
      <div
        role="listbox"
        aria-label={label}
        className={cn(
          "absolute left-0 top-full mt-1.5 z-50 rounded-xl border border-border bg-surface p-1.5 shadow-lg shadow-black/5 origin-top",
          isOpen
            ? "transition-all duration-200 ease-out opacity-100 translate-y-0 scale-100 pointer-events-auto visible"
            : "transition-all duration-150 ease-in opacity-0 -translate-y-2 scale-95 pointer-events-none invisible",
          fullWidth ? "w-full min-w-full" : "min-w-[200px]",
          menuClassName
        )}
      >
        <div className="space-y-0.5 max-h-60 overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-pressed [&::-webkit-scrollbar-thumb]:rounded-full">
          {options.map((option, index) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                style={{
                  transitionDelay: isOpen ? `${index * 20}ms` : "0ms",
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs text-left transition-all duration-200 ease-out cursor-pointer",
                  isOpen ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1",
                  isSelected
                    ? "bg-today-band/70 text-link font-bold"
                    : "text-textSecondary hover:bg-canvas hover:text-textPrimary font-medium"
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {option.badge}
                  {option.icon}
                  <span className="truncate">{option.label}</span>
                </div>

                {isSelected && (
                  <SoftAnimatedCheckmark className="h-3.5 w-3.5 text-link shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
