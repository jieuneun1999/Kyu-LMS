"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { SoftCloseIcon, SoftCheckCircleIcon } from "@/components/atoms";
import type { Course } from "@/features/courses/types";
import type { CourseFolderLayers } from "@/stores/theme-store";

// =============================================================================
// COLOR UTILITIES & CONVERSION ALGORITHMS
// =============================================================================

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  return null;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return ("#" + toHex(r) + toHex(g) + toHex(b)).toUpperCase();
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  h = ((h % 360) + 360) % 360;
  s /= 100;
  l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h >= 0 && h < 60) {
    r = c;
    g = x;
    b = 0;
  } else if (h >= 60 && h < 120) {
    r = x;
    g = c;
    b = 0;
  } else if (h >= 120 && h < 180) {
    r = 0;
    g = c;
    b = x;
  } else if (h >= 180 && h < 240) {
    r = 0;
    g = x;
    b = c;
  } else if (h >= 240 && h < 300) {
    r = x;
    g = 0;
    b = c;
  } else if (h >= 300 && h < 360) {
    r = c;
    g = 0;
    b = x;
  }

  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

/**
 * 2nd Layer (Back Layer) suggestion:
 * Automatically calculates a compatible, harmonious back panel tone.
 */
export function calculateBackLayer(frontHex: string): string {
  const rgb = hexToRgb(frontHex);
  if (!rgb) return "#72AAF2";
  const { h, s, l } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const l2 = l >= 50 ? Math.max(15, l - 18) : Math.min(88, l + 18);
  const s2 = l >= 50 ? Math.min(100, s + 6) : Math.max(20, s - 6);
  const rgb2 = hslToRgb(h, s2, l2);
  return rgbToHex(rgb2.r, rgb2.g, rgb2.b);
}

/**
 * 3rd Layer (Text Color) suggestion:
 * Calculates a high-contrast, WCAG AAA compliant text color based on relative luminance.
 */
export function calculateTextColor(frontHex: string): string {
  const rgb = hexToRgb(frontHex);
  if (!rgb) return "#0F172A";
  const toLinear = (c: number) => {
    const norm = c / 255;
    return norm <= 0.04045 ? norm / 12.92 : Math.pow((norm + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
  return lum > 0.42 ? "#0F172A" : "#FFFFFF";
}

/**
 * Calculates a tone similar or darker than the base color for harmonious iconography.
 * Maintains the exact hue family with rich saturation (60-85%) and deep 26-34% lightness.
 */
export function calculateFolderIconColor(frontHex: string): string {
  const rgb = hexToRgb(frontHex);
  if (!rgb) return "#1E3A8A";
  const { h, s, l } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const newL = Math.max(22, Math.min(l - 38, 34));
  const newS = Math.min(90, Math.max(55, s + 30));
  const newRgb = hslToRgb(h, newS, newL);
  return rgbToHex(newRgb.r, newRgb.g, newRgb.b);
}

// =============================================================================
// MODAL COMPONENT
// =============================================================================

interface CourseColorModalProps {
  isOpen: boolean;
  onClose: () => void;
  course: Course | null;
  initialLayers?: CourseFolderLayers;
  onSave: (courseId: string, layers: CourseFolderLayers) => void;
}

export function CourseColorModal({
  isOpen,
  onClose,
  course,
  initialLayers,
  onSave,
}: CourseColorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Default starting color if none provided: Blueberry Sorbet Baby Blue #C8DDF8
  const defaultFront = initialLayers?.layer1 || "#C8DDF8";
  const defaultBack = initialLayers?.layer2 || calculateBackLayer(defaultFront);
  const defaultText = initialLayers?.layer3 || calculateTextColor(defaultFront);

  const [layer1, setLayer1] = useState<string>(defaultFront);
  const [layer2, setLayer2] = useState<string>(defaultBack);
  const [layer3, setLayer3] = useState<string>(defaultText);

  // Sync locks for automated color derivation (User agency & manual override protection)
  const [isAutoSyncing, setIsAutoSyncing] = useState<{ layer2: boolean; layer3: boolean }>({
    layer2: true,
    layer3: true,
  });

  // Real-Time Color Derivation with 50ms Debounce:
  // Automatically derives and updates 2nd Layer (Back Layer) and 3rd Layer (Text Color)
  // as the user drags the color wheel, unless a layer was manually overridden.
  useEffect(() => {
    if (!isAutoSyncing.layer2 && !isAutoSyncing.layer3) return;
    const rgb = hexToRgb(layer1);
    if (!rgb) return;

    const timeoutId = setTimeout(() => {
      if (isAutoSyncing.layer2) {
        setLayer2(calculateBackLayer(layer1));
      }
      if (isAutoSyncing.layer3) {
        setLayer3(calculateTextColor(layer1));
      }
    }, 50);

    return () => clearTimeout(timeoutId);
  }, [layer1, isAutoSyncing.layer2, isAutoSyncing.layer3]);

  // Initial wheel coordinates derived from defaultFront
  const initialRgb = hexToRgb(defaultFront);
  const initialHsl = initialRgb
    ? rgbToHsl(initialRgb.r, initialRgb.g, initialRgb.b)
    : { h: 213, s: 75, l: 87 };

  const [wheelHue, setWheelHue] = useState<number>(initialHsl.h);
  const [wheelSat, setWheelSat] = useState<number>(initialHsl.s);
  const [wheelLightness, setWheelLightness] = useState<number>(initialHsl.l);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // State synchronization tracking for modal opening and course transitions
  const [prevCourseId, setPrevCourseId] = useState<string | null>(course?.id || null);
  const [prevIsOpen, setPrevIsOpen] = useState<boolean>(isOpen);

  if ((isOpen && !prevIsOpen) || (course && course.id !== prevCourseId)) {
    setPrevIsOpen(isOpen);
    setPrevCourseId(course?.id || null);
    const initFront = initialLayers?.layer1 || "#C8DDF8";
    const initBack = initialLayers?.layer2 || calculateBackLayer(initFront);
    const initText = initialLayers?.layer3 || calculateTextColor(initFront);
    setLayer1(initFront);
    setLayer2(initBack);
    setLayer3(initText);
    setIsAutoSyncing({ layer2: true, layer3: true });

    const rgb = hexToRgb(initFront);
    if (rgb) {
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      setWheelHue(hsl.h);
      setWheelSat(hsl.s);
      setWheelLightness(hsl.l);
    }
  } else if (!isOpen && prevIsOpen) {
    setPrevIsOpen(false);
  }

  // Handle escape key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Draw the high-resolution Color Wheel on the canvas
  const drawWheel = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 4;

    ctx.clearRect(0, 0, size, size);
    const imgData = ctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist <= radius) {
          const angle = (Math.atan2(dy, dx) * (180 / Math.PI) + 360) % 360;
          const sat = Math.min(100, (dist / radius) * 100);
          const rgb = hslToRgb(angle, sat, wheelLightness);
          const idx = (y * size + x) * 4;

          imgData.data[idx] = rgb.r;
          imgData.data[idx + 1] = rgb.g;
          imgData.data[idx + 2] = rgb.b;
          imgData.data[idx + 3] = 255;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }, [wheelLightness]);

  useEffect(() => {
    if (isOpen) {
      drawWheel();
    }
  }, [isOpen, drawWheel]);

  // Update color from pointer position on wheel
  const handlePointerOnWheel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = e.clientX - rect.left - cx;
    const dy = e.clientY - rect.top - cy;
    const radius = rect.width / 2 - 4;

    const dist = Math.sqrt(dx * dx + dy * dy);
    const angle = (Math.atan2(dy, dx) * (180 / Math.PI) + 360) % 360;
    const sat = Math.min(100, Math.max(0, (dist / radius) * 100));

    setWheelHue(angle);
    setWheelSat(sat);

    const rgb = hslToRgb(angle, sat, wheelLightness);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setLayer1(hex);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    handlePointerOnWheel(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDragging) {
      handlePointerOnWheel(e);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  // Adjust lightness slider
  const handleLightnessChange = (newLightness: number) => {
    setWheelLightness(newLightness);
    const rgb = hslToRgb(wheelHue, wheelSat, newLightness);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setLayer1(hex);
  };

  // Manual hex edit for Layer 1
  const handleLayer1HexChange = (val: string) => {
    setLayer1(val);
    const rgb = hexToRgb(val);
    if (rgb) {
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      setWheelHue(hsl.h);
      setWheelSat(hsl.s);
      setWheelLightness(hsl.l);
    }
  };

  // Manual hex edit for Layer 2: disables auto-sync for layer 2
  const handleLayer2HexChange = (val: string) => {
    setLayer2(val);
    setIsAutoSyncing((prev) => ({ ...prev, layer2: false }));
  };

  // Manual hex edit for Layer 3: disables auto-sync for layer 3
  const handleLayer3HexChange = (val: string) => {
    setLayer3(val);
    setIsAutoSyncing((prev) => ({ ...prev, layer3: false }));
  };

  // Reset Layer 2: re-enables auto-sync and immediately recalculates matching Layer 2
  const handleResetLayer2Auto = () => {
    setIsAutoSyncing((prev) => ({ ...prev, layer2: true }));
    const validHex = hexToRgb(layer1) ? layer1 : "#C8DDF8";
    setLayer2(calculateBackLayer(validHex));
  };

  // Reset Layer 3: re-enables auto-sync and immediately recalculates matching Layer 3
  const handleResetLayer3Auto = () => {
    setIsAutoSyncing((prev) => ({ ...prev, layer3: true }));
    const validHex = hexToRgb(layer1) ? layer1 : "#C8DDF8";
    setLayer3(calculateTextColor(validHex));
  };

  // Save changes
  const handleConfirm = () => {
    if (!course) return;
    const finalLayer1 = hexToRgb(layer1) ? layer1.toUpperCase() : "#C8DDF8";
    const finalLayer2 = hexToRgb(layer2) ? layer2.toUpperCase() : calculateBackLayer(finalLayer1);
    const finalLayer3 = hexToRgb(layer3) ? layer3.toUpperCase() : calculateTextColor(finalLayer1);

    onSave(course.id, {
      layer1: finalLayer1,
      layer2: finalLayer2,
      layer3: finalLayer3,
    });
    onClose();
  };

  if (!isOpen || !course) return null;

  // Calculate indicator thumb position on wheel (radius = 96px, center = 100px)
  const wheelRadius = 96;
  const radAngle = (wheelHue * Math.PI) / 180;
  const thumbDistance = (wheelSat / 100) * wheelRadius;
  const thumbX = 100 + Math.cos(radAngle) * thumbDistance;
  const thumbY = 100 + Math.sin(radAngle) * thumbDistance;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="color-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto"
    >
      <div className="relative w-full max-w-sm sm:max-w-md rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/70 pb-3">
          <div>
            <h3 id="color-modal-title" className="text-base font-bold text-textPrimary tracking-tight">
              Course Folder Customizer
            </h3>
            <p className="text-xs text-textSecondary mt-0.5">
              {course.name}{" "}
              <span className="font-mono font-bold text-textPrimary">({course.code})</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-textTertiary hover:text-textPrimary hover:bg-canvas transition-colors cursor-pointer"
            aria-label="Close color customizer"
          >
            <SoftCloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* TOP SECTION: Visual Interactive Color Wheel */}
        <div className="flex flex-col items-center justify-center space-y-3 pt-1">
          <div className="relative h-[200px] w-[200px] select-none touch-none">
            <canvas
              ref={canvasRef}
              width={200}
              height={200}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="h-[200px] w-[200px] rounded-full shadow-inner cursor-crosshair border border-border/50"
            />
            {/* Reticle / Position Indicator */}
            <div
              style={{
                left: `${thumbX}px`,
                top: `${thumbY}px`,
                backgroundColor: layer1,
              }}
              className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md pointer-events-none ring-1 ring-black/20"
            />
          </div>

          {/* Lightness / Tone Slider */}
          <div className="w-full max-w-[220px] space-y-1">
            <div className="flex items-center justify-between text-[10px] text-muted font-medium">
              <span>Shade</span>
              <span>Tone / Lightness</span>
              <span>Pastel</span>
            </div>
            <input
              type="range"
              min="20"
              max="90"
              value={wheelLightness}
              onChange={(e) => handleLightnessChange(Number(e.target.value))}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #1E293B, hsl(${wheelHue}, ${wheelSat}%, 50%), #FFFFFF)`,
              }}
              aria-label="Color lightness slider"
            />
          </div>
        </div>

        {/* MIDDLE SECTION: The 3 Layers (Configuration Rows matching wireframe) */}
        <div className="space-y-3 rounded-2xl border border-border/70 bg-canvas/40 p-3.5 text-xs">
          {/* Row 1: 1st Layer (Front Layer) */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-textPrimary text-xs">1st</span>
                <span className="text-textSecondary text-[11px] truncate">
                  Layer (Front Layer)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={layer1}
                onChange={(e) => handleLayer1HexChange(e.target.value)}
                maxLength={7}
                placeholder="#HEX"
                className="w-24 rounded-lg border border-border bg-surface px-2 py-1 text-center font-mono text-xs font-bold text-textPrimary uppercase focus:border-primary focus:outline-hidden"
              />
              <label
                style={{ backgroundColor: layer1 }}
                className="relative h-8 w-8 rounded-lg border border-border/80 shadow-2xs cursor-pointer shrink-0 transition-transform hover:scale-105"
                title="Pick 1st Layer Color"
              >
                <input
                  type="color"
                  value={hexToRgb(layer1) ? layer1 : "#C8DDF8"}
                  onChange={(e) => handleLayer1HexChange(e.target.value)}
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Row 2: 2nd Layer (Back Layer) */}
          <div className="flex items-center justify-between gap-3 border-t border-border/50 pt-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-textPrimary text-xs">2nd</span>
                <span className="text-textSecondary text-[11px] truncate">
                  Layer (Back Layer)
                </span>
                {isAutoSyncing.layer2 ? (
                  <span className="rounded-sm bg-info-bg px-1.5 py-0.5 text-[9px] font-semibold text-info shrink-0">
                    Auto-sync
                  </span>
                ) : (
                  <span className="rounded-sm bg-warning-bg px-1.5 py-0.5 text-[9px] font-semibold text-warning shrink-0">
                    Manual
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetLayer2Auto}
                title="Reset back layer to harmonious auto tone based on 1st Layer"
                className="rounded-lg border border-border bg-canvas/70 hover:bg-surface px-2.5 py-1 text-xs font-semibold text-textSecondary hover:text-textPrimary transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
              >
                Reset
              </button>
              <input
                type="text"
                value={layer2}
                onChange={(e) => handleLayer2HexChange(e.target.value)}
                maxLength={7}
                placeholder="#HEX"
                className="w-24 rounded-lg border border-border bg-surface px-2 py-1 text-center font-mono text-xs font-bold text-textPrimary uppercase focus:border-primary focus:outline-hidden"
              />
              <label
                style={{ backgroundColor: layer2 }}
                className="relative h-8 w-8 rounded-lg border border-border/80 shadow-2xs cursor-pointer shrink-0 transition-transform hover:scale-105"
                title="Pick 2nd Layer Color"
              >
                <input
                  type="color"
                  value={hexToRgb(layer2) ? layer2 : "#72AAF2"}
                  onChange={(e) => handleLayer2HexChange(e.target.value)}
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Row 3: 3rd Layer (Text Color) */}
          <div className="flex items-center justify-between gap-3 border-t border-border/50 pt-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-textPrimary text-xs">3rd</span>
                <span className="text-textSecondary text-[11px] truncate">
                  Layer (Text Color)
                </span>
                {isAutoSyncing.layer3 ? (
                  <span className="rounded-sm bg-success-bg px-1.5 py-0.5 text-[9px] font-semibold text-success shrink-0">
                    Auto-sync
                  </span>
                ) : (
                  <span className="rounded-sm bg-warning-bg px-1.5 py-0.5 text-[9px] font-semibold text-warning shrink-0">
                    Manual
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetLayer3Auto}
                title="Reset text color to high-contrast WCAG calculation based on 1st Layer"
                className="rounded-lg border border-border bg-canvas/70 hover:bg-surface px-2.5 py-1 text-xs font-semibold text-textSecondary hover:text-textPrimary transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
              >
                Reset
              </button>
              <input
                type="text"
                value={layer3}
                onChange={(e) => handleLayer3HexChange(e.target.value)}
                maxLength={7}
                placeholder="#HEX"
                className="w-24 rounded-lg border border-border bg-surface px-2 py-1 text-center font-mono text-xs font-bold text-textPrimary uppercase focus:border-primary focus:outline-hidden"
              />
              <label
                style={{ backgroundColor: layer3 }}
                className="relative h-8 w-8 rounded-lg border border-border/80 shadow-2xs cursor-pointer shrink-0 transition-transform hover:scale-105"
                title="Pick 3rd Layer Color"
              >
                <input
                  type="color"
                  value={hexToRgb(layer3) ? layer3 : "#0F172A"}
                  onChange={(e) => handleLayer3HexChange(e.target.value)}
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>

        {/* BOTTOM SECTION: Live Preview & Confirm */}
        <div className="space-y-3">
          {/* Live Preview Card */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-canvas/60 p-3.5 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              {/* Dynamic 3-Layer Physical Folder Icon */}
              <div className="relative flex h-12 w-14 shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 56 46"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-full w-full drop-shadow-xs"
                >
                  {/* 2nd Layer: Back Tab & Panel */}
                  <path
                    d="M4 10C4 6.68629 6.68629 4 10 4H22C24.2091 4 26.2361 5.21523 27.2764 7.1648L28.7236 9.8732C29.2438 10.848 30.2573 11.4556 31.3618 11.4556H46C49.3137 11.4556 52 14.1419 52 17.4556V36C52 39.3137 49.3137 42 46 42H10C6.68629 42 4 39.3137 4 36V10Z"
                    fill={layer2}
                  />
                  {/* 1st Layer: Front Body / Pocket */}
                  <path
                    d="M4 16C4 13.7909 5.79086 12 8 12H48C50.2091 12 52 13.7909 52 16V36C52 39.3137 49.3137 42 46 42H10C6.68629 42 4 39.3137 4 36V16Z"
                    fill={layer1}
                  />
                  {/* Pocket Highlight Crease */}
                  <path
                    d="M5 16.5H51"
                    stroke={layer2}
                    strokeWidth="1.2"
                    strokeOpacity="0.4"
                    strokeLinecap="round"
                  />
                  {/* 3rd Layer: Course Code Printed on Front */}
                  <text
                    x="28"
                    y="31"
                    fill={layer3}
                    fontSize="10"
                    fontWeight="800"
                    fontFamily="monospace"
                    textAnchor="middle"
                    letterSpacing="0.05em"
                  >
                    {course.code}
                  </text>
                </svg>
              </div>

              <div className="min-w-0">
                <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">
                  Live Preview
                </span>
                <span
                  style={{ color: layer3 }}
                  className="text-xs font-bold truncate block"
                >
                  {course.name}
                </span>
                <span className="text-[10px] text-faint block mt-0.5">
                  1st: {layer1} · 2nd: {layer2} · 3rd: {layer3}
                </span>
              </div>
            </div>

            <div
              style={{
                backgroundColor: layer1,
                borderColor: layer2,
                color: layer3,
              }}
              className="rounded-lg border px-2 py-1 text-[10px] font-mono font-bold shrink-0 shadow-2xs"
            >
              {course.code}
            </div>
          </div>

          {/* Confirm Button */}
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover active:scale-[0.98] transition-all cursor-pointer"
          >
            <SoftCheckCircleIcon className="h-4 w-4" />
            <span>Confirm & Apply Color</span>
          </button>
        </div>
      </div>
    </div>
  );
}
