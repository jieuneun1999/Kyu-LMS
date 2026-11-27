"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  SoftCloseIcon,
  SoftCheckCircleIcon,
  SoftRotateCcwIcon,
  NavCoursesIcon,
} from "@/components/atoms";
import type { Course } from "@/features/courses/types";
import type { CourseFolderLayers, WorkspaceFrame } from "@/stores/theme-store";
import { DEFAULT_WORKSPACE_THEME, type WorkspaceTheme } from "@/lib/appearance-themes.generated";
import {
  hexToRgb,
  rgbToHex,
  rgbToHsl,
  hslToRgb,
  normalizeHex,
  calculateBackLayer,
  calculateTextColor,
  calculateFolderIconColor,
  deriveCourseVisualsFromHex,
  getCoursePresetSwatches,
  getContrastRatio,
} from "@/lib/course-pastels";

export { hexToRgb, calculateBackLayer, calculateTextColor, calculateFolderIconColor };

// =============================================================================
// MODAL COMPONENT
// =============================================================================

interface CourseColorModalProps {
  isOpen: boolean;
  onClose: () => void;
  course: Course | null;
  initialLayers?: CourseFolderLayers;
  isDark?: boolean;
  workspaceTheme?: WorkspaceTheme;
  workspaceFrame?: WorkspaceFrame;
  hasCustomColor?: boolean;
  onSave: (courseId: string, layers: CourseFolderLayers) => void;
  onResetToDefault?: (courseId: string) => void;
}

export function CourseColorModal({
  isOpen,
  onClose,
  course,
  initialLayers,
  isDark = false,
  workspaceTheme = DEFAULT_WORKSPACE_THEME,
  workspaceFrame = "night",
  hasCustomColor = false,
  onSave,
  onResetToDefault,
}: CourseColorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const defaultFront = normalizeHex(initialLayers?.layer1) ?? "#C8DDF8";
  const defaultBack = normalizeHex(initialLayers?.layer2) ?? calculateBackLayer(defaultFront, isDark);
  const defaultText = normalizeHex(initialLayers?.layer3) ?? calculateTextColor(defaultFront);

  const [layer1, setLayer1] = useState<string>(defaultFront);
  const [layer2, setLayer2] = useState<string>(defaultBack);
  const [layer3, setLayer3] = useState<string>(defaultText);

  // Sync locks for automated color derivation
  const [isAutoSyncing, setIsAutoSyncing] = useState<{ layer2: boolean; layer3: boolean }>({
    layer2: true,
    layer3: true,
  });

  // Real-Time Color Derivation with 50ms Debounce
  useEffect(() => {
    if (!isAutoSyncing.layer2 && !isAutoSyncing.layer3) return;
    const normalized = normalizeHex(layer1);
    if (!normalized) return;

    const timeoutId = setTimeout(() => {
      if (isAutoSyncing.layer2) {
        setLayer2(calculateBackLayer(normalized, isDark));
      }
      if (isAutoSyncing.layer3) {
        setLayer3(calculateTextColor(normalized));
      }
    }, 50);

    return () => clearTimeout(timeoutId);
  }, [layer1, isAutoSyncing.layer2, isAutoSyncing.layer3, isDark]);

  // Initial wheel coordinates derived from defaultFront
  const initialRgb = hexToRgb(defaultFront);
  const initialHsl = initialRgb
    ? rgbToHsl(initialRgb.r, initialRgb.g, initialRgb.b)
    : { h: 213, s: 75, l: 87 };

  const [wheelHue, setWheelHue] = useState<number>(initialHsl.h);
  const [wheelSat, setWheelSat] = useState<number>(initialHsl.s);
  const [wheelLightness, setWheelLightness] = useState<number>(initialHsl.l);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [prevCourseId, setPrevCourseId] = useState<string | null>(course?.id || null);
  const [prevIsOpen, setPrevIsOpen] = useState<boolean>(isOpen);

  if ((isOpen && !prevIsOpen) || (course && course.id !== prevCourseId)) {
    setPrevIsOpen(isOpen);
    setPrevCourseId(course?.id || null);
    const initFront = normalizeHex(initialLayers?.layer1) ?? "#C8DDF8";
    const initBack = normalizeHex(initialLayers?.layer2) ?? calculateBackLayer(initFront, isDark);
    const initText = normalizeHex(initialLayers?.layer3) ?? calculateTextColor(initFront);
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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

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

  const syncWheelFromHex = (hex: string) => {
    const rgb = hexToRgb(hex);
    if (!rgb) return;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    setWheelHue(hsl.h);
    setWheelSat(hsl.s);
    setWheelLightness(hsl.l);
  };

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

  const handleLightnessChange = (newLightness: number) => {
    setWheelLightness(newLightness);
    const rgb = hslToRgb(wheelHue, wheelSat, newLightness);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setLayer1(hex);
  };

  const handleSelectPreset = (hex: string) => {
    const norm = normalizeHex(hex) ?? "#C8DDF8";
    const back = calculateBackLayer(norm, isDark);
    const text = calculateTextColor(norm);
    setLayer1(norm);
    setLayer2(back);
    setLayer3(text);
    setIsAutoSyncing({ layer2: true, layer3: true });
    syncWheelFromHex(norm);
  };

  const handleLayer1HexChange = (val: string) => {
    setLayer1(val);
    const norm = normalizeHex(val);
    if (norm) {
      syncWheelFromHex(norm);
    }
  };

  const handleLayer2HexChange = (val: string) => {
    setLayer2(val);
    setIsAutoSyncing((prev) => ({ ...prev, layer2: false }));
  };

  const handleLayer3HexChange = (val: string) => {
    setLayer3(val);
    setIsAutoSyncing((prev) => ({ ...prev, layer3: false }));
  };

  const handleResetLayer2Auto = () => {
    setIsAutoSyncing((prev) => ({ ...prev, layer2: true }));
    const validHex = normalizeHex(layer1) ?? "#C8DDF8";
    setLayer2(calculateBackLayer(validHex, isDark));
  };

  const handleResetLayer3Auto = () => {
    setIsAutoSyncing((prev) => ({ ...prev, layer3: true }));
    const validHex = normalizeHex(layer1) ?? "#C8DDF8";
    setLayer3(calculateTextColor(validHex));
  };

  const validLayer1 = normalizeHex(layer1);
  const validLayer2 = normalizeHex(layer2);
  const validLayer3 = normalizeHex(layer3);
  const hasInvalidHex = !validLayer1 || !validLayer2 || !validLayer3;

  const handleConfirm = () => {
    if (!course || !validLayer1 || !validLayer2 || !validLayer3) return;
    onSave(course.id, {
      layer1: validLayer1,
      layer2: validLayer2,
      layer3: validLayer3,
    });
    onClose();
  };

  const handleResetAllToDefault = () => {
    if (!course || !onResetToDefault) return;
    onResetToDefault(course.id);
    onClose();
  };

  if (!isOpen || !course) return null;

  const presets = getCoursePresetSwatches(workspaceTheme, isDark);
  const previewVisuals = deriveCourseVisualsFromHex(validLayer1 ?? defaultFront, {
    isDark,
    sidebarDark: isDark || workspaceFrame === "night",
    layer2: validLayer2 ?? undefined,
    layer3: validLayer3 ?? undefined,
    isCustomized: true,
  });
  const textContrast = getContrastRatio(previewVisuals.cardBgHex, previewVisuals.textHex);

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
      <div className="relative flex w-full max-w-sm sm:max-w-md max-h-[90dvh] flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl animate-in zoom-in-95 duration-200 my-auto">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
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

        {/* Quick Theme Preset Swatches */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-5 sm:p-6 space-y-4">
        <div className="space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-textTertiary block">
            Theme Presets
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {presets.map((preset) => {
              const isSelected = validLayer1 === preset.hex.toUpperCase();
              return (
                <button
                  key={preset.colorKey}
                  type="button"
                  onClick={() => handleSelectPreset(preset.hex)}
                  aria-label={`Select ${preset.name} preset (${preset.hex})`}
                  aria-pressed={isSelected}
                  style={{
                    backgroundColor: preset.hex,
                    borderColor: isSelected ? "var(--primary)" : calculateBackLayer(preset.hex, isDark),
                  }}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                    isSelected ? "ring-2 ring-primary/35 shadow-xs scale-[1.03]" : "hover:scale-[1.03]"
                  }`}
                >
                  <span
                    style={{ backgroundColor: calculateFolderIconColor(preset.hex) }}
                    className="h-2 w-2 rounded-full shrink-0"
                  />
                  <span style={{ color: calculateTextColor(preset.hex) }}>{preset.name}</span>
                </button>
              );
            })}
          </div>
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
            <div
              style={{
                left: `${thumbX}px`,
                top: `${thumbY}px`,
                backgroundColor: validLayer1 ?? defaultFront,
              }}
              className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md pointer-events-none ring-1 ring-black/20"
            />
          </div>

          {/* Full-Range Lightness Slider (0% black to 100% white) */}
          <div className="w-full max-w-[230px] space-y-1">
            <div className="flex items-center justify-between text-[10px] text-muted font-medium">
              <span>Deep</span>
              <span>Tone / Lightness</span>
              <span>Light</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={Math.round(wheelLightness)}
              onChange={(e) => handleLightnessChange(Number(e.target.value))}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #000000, hsl(${wheelHue}, ${wheelSat}%, 50%), #FFFFFF)`,
              }}
              aria-label="Color lightness slider"
            />
          </div>
        </div>

        {/* MIDDLE SECTION: The 3 Layers */}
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
                aria-label="1st Layer HEX color"
                aria-invalid={!validLayer1}
                className={`w-24 rounded-lg border bg-surface px-2 py-1 text-center font-mono text-xs font-bold text-textPrimary uppercase focus:outline-hidden ${
                  validLayer1 ? "border-border focus:border-primary" : "border-danger focus:border-danger"
                }`}
              />
              <label
                style={{ backgroundColor: validLayer1 ?? defaultFront }}
                className="relative h-8 w-8 rounded-lg border border-border/80 shadow-2xs cursor-pointer shrink-0 transition-transform hover:scale-105"
                title="Pick 1st Layer Color"
              >
                <input
                  type="color"
                  value={validLayer1 ?? defaultFront}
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
                Auto
              </button>
              <input
                type="text"
                value={layer2}
                onChange={(e) => handleLayer2HexChange(e.target.value)}
                maxLength={7}
                placeholder="#HEX"
                aria-label="2nd Layer HEX color"
                aria-invalid={!validLayer2}
                className={`w-24 rounded-lg border bg-surface px-2 py-1 text-center font-mono text-xs font-bold text-textPrimary uppercase focus:outline-hidden ${
                  validLayer2 ? "border-border focus:border-primary" : "border-danger focus:border-danger"
                }`}
              />
              <label
                style={{ backgroundColor: validLayer2 ?? defaultBack }}
                className="relative h-8 w-8 rounded-lg border border-border/80 shadow-2xs cursor-pointer shrink-0 transition-transform hover:scale-105"
                title="Pick 2nd Layer Color"
              >
                <input
                  type="color"
                  value={validLayer2 ?? defaultBack}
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
                Auto
              </button>
              <input
                type="text"
                value={layer3}
                onChange={(e) => handleLayer3HexChange(e.target.value)}
                maxLength={7}
                placeholder="#HEX"
                aria-label="3rd Layer HEX color"
                aria-invalid={!validLayer3}
                className={`w-24 rounded-lg border bg-surface px-2 py-1 text-center font-mono text-xs font-bold text-textPrimary uppercase focus:outline-hidden ${
                  validLayer3 ? "border-border focus:border-primary" : "border-danger focus:border-danger"
                }`}
              />
              <label
                style={{ backgroundColor: validLayer3 ?? defaultText }}
                className="relative h-8 w-8 rounded-lg border border-border/80 shadow-2xs cursor-pointer shrink-0 transition-transform hover:scale-105"
                title="Pick 3rd Layer Color"
              >
                <input
                  type="color"
                  value={validLayer3 ?? defaultText}
                  onChange={(e) => handleLayer3HexChange(e.target.value)}
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>
          </div>

          {hasInvalidHex && (
            <p role="alert" className="text-[11px] font-semibold text-danger pt-1">
              Enter a valid 3- or 6-digit HEX code (e.g. #E5A185).
            </p>
          )}
        </div>

        {/* BOTTOM SECTION: Multi-Surface Live Preview */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-border/80 bg-canvas/60 p-3.5 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-textTertiary uppercase tracking-wider">
                Live Multi-Surface Preview
              </span>
              <span className="text-[10px] font-mono font-semibold text-textSecondary">
                {textContrast.toFixed(1)}:1 contrast
              </span>
            </div>

            {/* Folder Card & Code Pill */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex h-11 w-13 shrink-0 items-center justify-center">
                  <svg
                    viewBox="0 0 56 46"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-full w-full drop-shadow-xs"
                  >
                    <path
                      d="M4 10C4 6.68629 6.68629 4 10 4H22C24.2091 4 26.2361 5.21523 27.2764 7.1648L28.7236 9.8732C29.2438 10.848 30.2573 11.4556 31.3618 11.4556H46C49.3137 11.4556 52 14.1419 52 17.4556V36C52 39.3137 49.3137 42 46 42H10C6.68629 42 4 39.3137 4 36V10Z"
                      fill={previewVisuals.folderBackBg}
                    />
                    <path
                      d="M4 16C4 13.7909 5.79086 12 8 12H48C50.2091 12 52 13.7909 52 16V36C52 39.3137 49.3137 42 46 42H10C6.68629 42 4 39.3137 4 36V16Z"
                      fill={previewVisuals.folderPocketBg}
                    />
                    <path
                      d="M5 16.5H51"
                      stroke={previewVisuals.folderBackBg}
                      strokeWidth="1.2"
                      strokeOpacity="0.4"
                      strokeLinecap="round"
                    />
                    <text
                      x="28"
                      y="31"
                      fill={previewVisuals.textHex}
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
                  <span className="text-xs font-bold text-textPrimary truncate block">
                    {course.name}
                  </span>
                  <span className="text-[10px] font-mono text-textSecondary block mt-0.5">
                    {previewVisuals.cardBgHex} · {previewVisuals.folderBackBg} · {previewVisuals.textHex}
                  </span>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: previewVisuals.cardBgHex,
                  borderColor: previewVisuals.borderHex,
                  color: previewVisuals.textHex,
                }}
                className="rounded-lg border px-2 py-1 text-[10px] font-mono font-bold shrink-0 shadow-2xs"
              >
                {course.code}
              </div>
            </div>

            {/* Sidebar Selected + Mini Workspace Header */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div className="rounded-xl bg-sidebar p-2 space-y-1">
                <span className="text-[9px] font-bold uppercase tracking-wider text-sidebar-muted block px-1">
                  Sidebar Selected
                </span>
                <div
                  style={{
                    backgroundColor: previewVisuals.sidebarActiveBg,
                    color: previewVisuals.sidebarActiveText,
                    borderColor: previewVisuals.sidebarActiveBorder,
                  }}
                  className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold truncate"
                >
                  <NavCoursesIcon className="h-3 w-3 shrink-0" />
                  <span className="truncate">{course.name}</span>
                </div>
              </div>

              <div className="rounded-xl border border-border/60 bg-surface p-2 space-y-1">
                <span className="text-[9px] font-bold uppercase tracking-wider text-textTertiary block">
                  Workspace Header
                </span>
                <div>
                  <div
                    style={{ backgroundColor: previewVisuals.folderBackBg }}
                    className="h-2 w-12 rounded-t-md"
                  />
                  <div
                    style={{
                      backgroundColor: previewVisuals.folderPocketBg,
                      color: previewVisuals.titleHex,
                    }}
                    className="rounded-b-lg rounded-tr-lg px-2 py-1 text-[11px] font-bold truncate"
                  >
                    {course.name}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {onResetToDefault && (
              <button
                type="button"
                onClick={handleResetAllToDefault}
                disabled={!hasCustomColor}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-3 text-xs font-bold text-textSecondary hover:text-textPrimary hover:bg-canvas disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
              >
                <SoftRotateCcwIcon className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              disabled={hasInvalidHex}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <SoftCheckCircleIcon className="h-4 w-4" />
              <span>Confirm & Apply Color</span>
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
