"use client";

import { useCallback, useId, useRef, useState } from "react";
import type { JSX, PointerEvent } from "react";
import { Icon } from "@/components/admin/icon";
import { useOutsideClose } from "@/lib/use-outside-close";
import { normalizeBrandColor } from "@/lib/brand-colors";
import { cn } from "@/lib/utils";
import { inputClasses } from "./input";
import { useAnchoredPopover } from "./use-anchored-popover";

export type ColorPreset = { name: string; hex: string };

type Spectrum = { hue: number; saturation: number; brightness: number };
type Channel = "hex" | "rgb";
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function hexToRgb(hex: string): number[] {
  return [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
}

function rgbToHex(rgb: number[]): string {
  return "#" + rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function toSpectrum(hex: string, previousHue = 0): Spectrum {
  const [r = 0, g = 0, b = 0] = hexToRgb(hex).map((channel) => channel / 255);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  const sector = max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
  return {
    hue: delta === 0 ? previousHue : (sector * 60 + 360) % 360,
    saturation: max === 0 ? 0 : delta / max,
    brightness: max,
  };
}

function toHex({ hue, saturation, brightness }: Spectrum): string {
  const channel = (offset: number) => {
    const k = (offset + hue / 60) % 6;
    return Math.round(255 * brightness * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return rgbToHex([channel(5), channel(3), channel(1)]);
}

function parseColor(field: Channel, raw: string): string | null {
  if (field === "hex") {
    const hex = raw.trim().replace(/^#/, "");
    return /^[\da-f]{6}$/i.test(hex) ? "#" + hex.toUpperCase() : null;
  }
  const text = raw.trim().replace(/^rgb\(\s*(.*?)\s*\)$/i, "$1");
  if (!/^\d{1,3}(?:\s*,\s*\d{1,3}){2}$/.test(text)) return null;
  const rgb = text.split(",").map(Number);
  return rgb.every((channel) => channel <= 255) ? rgbToHex(rgb) : null;
}

interface ColorPickerFieldProps {
  label: string;
  description?: string;
  value: string;
  onChange: (hex: string) => void;
  presets: readonly ColorPreset[];
  disabled?: boolean;
}

export function ColorPickerField({
  label, description, value, onChange, presets, disabled,
}: ColorPickerFieldProps): JSX.Element {
  const hex = normalizeBrandColor(value, "#FFFFFF").toUpperCase();
  const [open, setOpen] = useState(false);
  const [spectrum, setSpectrum] = useState(() => toSpectrum(hex));
  const [editing, setEditing] = useState<{ field: Channel; value: string } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const id = useId();
  const panel = useAnchoredPopover<HTMLDivElement>(open, trigger, { width: 336, maxHeight: 560, fitContent: true });
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(open, close, wrapper);

  function applySpectrum(next: Spectrum) {
    setEditing(null);
    setSpectrum(next);
    onChange(toHex(next));
  }

  function pointerColor(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    applySpectrum({
      ...spectrum,
      saturation: clamp((event.clientX - rect.left) / rect.width),
      brightness: clamp(1 - (event.clientY - rect.top) / rect.height),
    });
  }

  const textValue = (field: Channel) => editing?.field === field ? editing.value
    : field === "hex" ? hex : hexToRgb(hex).join(", ");
  const hexInvalid = editing?.field === "hex" && !parseColor("hex", editing.value);
  const rgbInvalid = editing?.field === "rgb" && !parseColor("rgb", editing.value);

  function edit(field: Channel, raw: string) {
    setEditing({ field, value: raw });
    const next = parseColor(field, raw);
    if (!next) return;
    setSpectrum(toSpectrum(next, spectrum.hue));
    onChange(next);
  }

  return (
    <div
      ref={wrapper}
      className="min-w-0"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        trigger.current?.focus();
        close();
      }}
    >
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-label={`Choose ${label.toLowerCase()} color, ${hex}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          if (open) return close();
          setSpectrum(toSpectrum(hex));
          setEditing(null);
          setOpen(true);
        }}
        className={cn("group flex w-full min-w-0 items-start gap-2.5 rounded-xl border bg-white p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60",
          open ? "border-burnt" : "border-hairline hover:border-outline")}
      >
        <span aria-hidden className="mt-0.5 size-6 shrink-0 rounded-md border border-line" style={{ backgroundColor: hex }} />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-ink">{label}</span>
          <span className="mt-0.5 block font-mono text-xs font-medium text-muted">{hex}</span>
          {description && <span className="mt-1 block text-xs text-muted">{description}</span>}
        </span>
        <Icon name="chevron-down" className={cn("mt-0.5 size-3.5 shrink-0 text-glyph", open && "rotate-180")} />
      </button>
      {open && (
        <div ref={panel} id={id} popover="manual" role="dialog" aria-label={`${label} color`}
          className="fixed inset-auto m-0 space-y-4 overflow-y-auto overscroll-contain rounded-xl border border-hairline bg-white p-4 text-ink shadow-popover">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">{label} color</span>
            <span aria-hidden className="size-6 rounded-full border border-line" style={{ backgroundColor: hex }} />
          </div>
          <p id={`${id}-keys`} className="sr-only">Use left and right arrows for saturation, and up and down arrows for brightness.</p>
          <button
            type="button"
            aria-label={`Color spectrum, saturation ${Math.round(spectrum.saturation * 100)}%, brightness ${Math.round(spectrum.brightness * 100)}%`}
            aria-describedby={`${id}-keys`}
            className="relative block h-32 w-full touch-none cursor-crosshair rounded-lg border border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
            style={{
              backgroundColor: `hsl(${spectrum.hue} 100% 50%)`,
              backgroundImage: "linear-gradient(to top, black, transparent), linear-gradient(to right, white, transparent)",
            }}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              pointerColor(event);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) pointerColor(event);
            }}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 0.1 : 0.01;
              const horizontal = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
              const vertical = event.key === "ArrowDown" ? -step : event.key === "ArrowUp" ? step : 0;
              if (!horizontal && !vertical) return;
              event.preventDefault();
              applySpectrum({ ...spectrum, saturation: clamp(spectrum.saturation + horizontal), brightness: clamp(spectrum.brightness + vertical) });
            }}
          >
            <span aria-hidden className="pointer-events-none absolute size-4 -translate-1/2 rounded-full border-2 border-white ring-1 ring-ink/70"
              style={{ left: `${spectrum.saturation * 100}%`, top: `${(1 - spectrum.brightness) * 100}%`, backgroundColor: hex }} />
          </button>
          <label className="block text-xs font-semibold">
            Hue
            <input type="range" min={0} max={359} value={Math.floor(spectrum.hue)}
              onChange={(event) => applySpectrum({ ...spectrum, hue: Number(event.currentTarget.value) })}
              className="mt-2 block h-3 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-white [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-ink [&::-moz-range-thumb]:bg-white"
              style={{ backgroundImage: `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 360].map(hue => `hsl(${hue} 100% 50%)`).join(", ")})` }} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            {(["hex", "rgb"] as const).map((field) => {
              const invalid = field === "hex" ? hexInvalid : rgbInvalid;
              return (
                <label key={field} className="min-w-0 space-y-1 text-xs font-semibold">
                  <span>{field.toUpperCase()}</span>
                  <input
                    value={textValue(field)}
                    onChange={(event) => edit(field, event.currentTarget.value)}
                    onBlur={() => { if (!invalid) setEditing(null); }}
                    aria-invalid={invalid}
                    aria-describedby={invalid ? `${id}-${field}-error` : undefined}
                    autoComplete="off"
                    spellCheck={false}
                    className={cn(inputClasses(invalid, false, true), "font-mono")}
                  />
                  {invalid && <span id={`${id}-${field}-error`} className="block text-xs text-danger-dark">
                    {field === "hex" ? "Enter 6 hex digits." : "Enter 3 values from 0 to 255, separated by commas."}
                  </span>}
                </label>
              );
            })}
          </div>
          <div className="border-t border-hairline pt-3">
            <p className="mb-2 text-xs font-semibold text-body">Presets</p>
            <div className="flex flex-wrap gap-2">
              {presets.map(({ name, hex: preset }) => (
                <button key={name} type="button" aria-label={`${name}, ${preset}`} aria-pressed={hex === preset.toUpperCase()}
                  title={name} onClick={() => applySpectrum(toSpectrum(preset, spectrum.hue))}
                  className="grid size-9 place-items-center rounded-lg border border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                  style={{ backgroundColor: preset }}>
                  {hex === preset.toUpperCase() && <span className="grid size-5 place-items-center rounded-full bg-white text-ink">
                    <Icon name="check" className="size-3" />
                  </span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
