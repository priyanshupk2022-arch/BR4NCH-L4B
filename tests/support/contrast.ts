/**
 * WCAG 2.x relative luminance and contrast (06b §2 contrast ledger): sRGB channels linearized
 * with the 0.04045 break, weights 0.2126/0.7152/0.0722, ratio (Llight + .05)/(Ldark + .05).
 * Pass/fail always uses the unrounded ratio.
 */
export type Rgb = readonly [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (m === null || m[1] === undefined) throw new RangeError(`Not a #rrggbb colour: ${hex}`);
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Composite a translucent colour over an opaque one. */
export function over(top: readonly [number, number, number, number], under: Rgb): Rgb {
  const [r, g, b, a] = top;
  return [r * a + under[0] * (1 - a), g * a + under[1] * (1 - a), b * a + under[2] * (1 - a)];
}

/** 06b §2 ledger rows: ink tokens × substrate tokens with published two-decimal ratios. */
export const TEXT_INKS = ["--ink", "--ink-secondary", "--ink-caption", "--spruce", "--ochre", "--oxide", "--blue", "--slate"] as const;
export const GRAPHIC_INKS = ["--control-edge", "--focus"] as const;
export const SUBSTRATES = ["--sheet", "--canvas", "--well", "--float", "--selection", "--arming-surface"] as const;

export const PUBLISHED: Readonly<Record<string, readonly number[]>> = {
  "--ink": [15.11, 13.72, 12.42, 15.37, 12.73, 12.71],
  "--ink-secondary": [10.03, 9.11, 8.24, 10.2, 8.45, 8.44],
  "--ink-caption": [8.82, 8.01, 7.25, 8.97, 7.43, 7.42],
  "--spruce": [8.61, 7.81, 7.07, 8.75, 7.25, 7.24],
  "--ochre": [8.7, 7.9, 7.15, 8.85, 7.33, 7.32],
  "--oxide": [8.7, 7.9, 7.15, 8.85, 7.33, 7.32],
  "--blue": [9.16, 8.32, 7.53, 9.32, 7.72, 7.71],
  "--slate": [8.56, 7.77, 7.04, 8.71, 7.21, 7.21],
  "--control-edge": [4.75, 4.31, 3.9, 4.83, 4.0, 3.99],
  "--focus": [8.61, 7.82, 7.08, 8.76, 7.25, 7.25],
};
