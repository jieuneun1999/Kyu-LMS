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
  disabled?: boolean;
  align?: "left" | "right";
  compact?: boolean;
  ariaLabel?: string;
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
  disabled = false,
  align = "left",
  compact = false,
  ariaLabel,
}: SoftDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuOpen = isOpen && !disabled;
  const accessibleLabel = ariaLabel ?? label;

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

    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen]);

  // Close on Escape key without dismissing parent modals/drawers
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && menuOpen) {
        event.stopPropagation();
        setIsOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("keydown", handleKeyDown, true);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [menuOpen]);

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
        disabled={disabled}
        onClick={() => {
          if (!disabled) setIsOpen((prev) => !prev);
        }}
        aria-haspopup="listbox"
        aria-expanded={menuOpen}
        aria-label={accessibleLabel}
        className={cn(
          "min-w-0",
          variant === "ghost"
            ? "group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm sm:text-base font-semibold text-textPrimary hover:bg-button-secondary/70 transition-all duration-150 cursor-pointer focus:outline-hidden"
            : "group flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-textSecondary shadow-2xs hover:border-divider-dash hover:bg-canvas/60 focus:outline-hidden transition-all duration-200 cursor-pointer",
          fullWidth && (compact ? "w-full" : "w-full py-2.5"),
          compact && (variant === "ghost" ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-xs"),
          disabled && "opacity-50 pointer-events-none cursor-not-allowed",
          menuOpen && (variant === "ghost" ? "bg-button-secondary/80" : "border-primary ring-2 ring-primary/15 shadow-xs bg-canvas/40"),
          className
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {prefix && (
            <span className="shrink-0 text-textSecondary font-medium select-none">{prefix}</span>
          )}
          {selectedOption?.badge}
          {selectedOption?.icon}
          <span
            className={cn(
              "min-w-0 truncate font-medium sm:font-semibold",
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
            menuOpen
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
        aria-label={accessibleLabel}
        aria-hidden={!menuOpen}
        className={cn(
          "absolute top-full mt-1.5 z-50 rounded-xl border border-border bg-surface p-1.5 shadow-lg shadow-black/5",
          align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left",
          menuOpen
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
                tabIndex={menuOpen ? 0 : -1}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                style={{
                  transitionDelay: menuOpen ? `${index * 20}ms` : "0ms",
                }}
                className={cn(
                  "flex w-full min-w-0 items-center justify-between gap-2.5 rounded-lg text-xs text-left transition-all duration-200 ease-out cursor-pointer",
                  compact ? "px-2.5 py-1.5" : "px-3 py-2",
                  menuOpen ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1",
                  isSelected
                    ? "bg-today-band/70 text-link font-bold"
                    : "text-textSecondary hover:bg-canvas hover:text-textPrimary font-medium"
                )}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {option.badge}
                  {option.icon}
                  <span className="min-w-0 truncate">{option.label}</span>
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
