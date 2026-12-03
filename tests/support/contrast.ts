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

/**
 * 06b §2 ledger rows: ink tokens × substrate tokens with published two-decimal ratios, republished
 * for the founder-approved vibrant tactile palette (PR #11). Same pairs, same 7:1 and 3:1 floors.
 */
export const TEXT_INKS = ["--ink", "--ink-secondary", "--ink-caption", "--spruce", "--ochre", "--oxide", "--blue", "--slate"] as const;
export const GRAPHIC_INKS = ["--control-edge", "--focus"] as const;
export const SUBSTRATES = ["--sheet", "--canvas", "--well", "--float", "--selection", "--arming-surface"] as const;

export const PUBLISHED: Readonly<Record<string, readonly number[]>> = {
  "--ink": [16.95, 15.71, 14.63, 17.11, 14.63, 15.26],
  "--ink-secondary": [11.81, 10.95, 10.2, 11.92, 10.2, 10.63],
  "--ink-caption": [10.15, 9.41, 8.76, 10.24, 8.76, 9.13],
  "--spruce": [8.92, 8.27, 7.7, 9.0, 7.7, 8.03],
  "--ochre": [8.91, 8.26, 7.7, 9.0, 7.7, 8.02],
  "--oxide": [9.55, 8.85, 8.25, 9.64, 8.25, 8.6],
  "--blue": [11.09, 10.27, 9.57, 11.19, 9.57, 9.98],
  "--slate": [9.22, 8.55, 7.96, 9.31, 7.96, 8.3],
  "--control-edge": [4.78, 4.43, 4.13, 4.83, 4.13, 4.3],
  "--focus": [6.23, 5.77, 5.38, 6.29, 5.38, 5.61],
};
