"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type VoiceState = "speech" | "quiet" | "silent";

const BARS = 28;
const SPEECH_ON = 0.035;
const SPEECH_OFF = 0.02;
const SILENT_AFTER_MS = 8000;

// Bars follow the analyser's speech band (~90 Hz to 4 kHz) and are written through refs, so the meter never re-renders React.
export function LectureLiveMeter({ analyser, onVoice, className }: {
  analyser: AnalyserNode | null;
  onVoice: (state: VoiceState) => void;
  className?: string;
}) {
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const report = useRef(onVoice);
  useEffect(() => { report.current = onVoice; }, [onVoice]);

  useEffect(() => {
    if (!analyser) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const spectrum = new Uint8Array(analyser.frequencyBinCount);
    const wave = new Float32Array(analyser.fftSize);
    const binHz = analyser.context.sampleRate / analyser.fftSize;
    const low = Math.max(1, Math.round(90 / binHz));
    const high = Math.min(spectrum.length - 1, Math.round(4000 / binHz));
    const levels = new Float32Array(BARS);
    let speaking = false, lastSpeech = performance.now(), state: VoiceState = "quiet", frame = 0, last = 0;

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (reduced && time - last < 250) return;
      last = time;
      analyser.getByteFrequencyData(spectrum);
      analyser.getFloatTimeDomainData(wave);
      let sum = 0;
      for (const sample of wave) sum += sample * sample;
      const rms = Math.sqrt(sum / wave.length);
      speaking = speaking ? rms > SPEECH_OFF : rms > SPEECH_ON;
      if (speaking) lastSpeech = time;
      const next: VoiceState = speaking ? "speech" : time - lastSpeech > SILENT_AFTER_MS ? "silent" : "quiet";
      if (next !== state) { state = next; report.current(next); }

      for (let index = 0; index < BARS; index++) {
        // Mirror the band around the centre so the meter reads as a voice, not an equaliser.
        const position = Math.abs(index - (BARS - 1) / 2) / ((BARS - 1) / 2);
        const from = Math.floor(low + position * (high - low) * 0.92);
        const to = Math.max(from + 1, Math.floor(low + (position + 1 / BARS) * (high - low) * 0.92));
        let peak = 0;
        for (let bin = from; bin < to && bin < spectrum.length; bin++) peak = Math.max(peak, spectrum[bin]);
        const target = Math.min(1, Math.pow(peak / 255, 1.6) * (1.25 - position * 0.45) + rms * 2.2);
        levels[index] += (target - levels[index]) * (reduced ? 1 : target > levels[index] ? 0.55 : 0.14);
        const bar = bars.current[index];
        if (bar) bar.style.transform = `scaleY(${Math.max(0.08, levels[index]).toFixed(3)})`;
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [analyser]);

  return (
    <div aria-hidden="true" className={cn("flex h-9 items-center justify-center gap-[3px]", className)}>
      {Array.from({ length: BARS }, (_, index) => (
        <span key={index} ref={node => { bars.current[index] = node; }}
          className="kyu-meter-bar h-full w-[3px] origin-center rounded-full bg-current"
          style={{ transform: "scaleY(0.08)" }} />
      ))}
    </div>
  );
}
