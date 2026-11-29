/**
 * Principle #20 motion runtime (06b §3). Native Web Animations API only, 0-byte dependency.
 *
 * - Every required fact, control and focus ring is already at its final pose before any call
 *   here. Recipes animate inert, `aria-hidden`, `pointer-events:none` overlays or a rule.
 * - Feature-detect `Element.animate`. Missing API, reduced motion, forced colours or print give
 *   the final pose immediately.
 * - At most one handle per mark key. Re-entry cancels the previous handle first. A change of
 *   `prefers-reduced-motion` or a print request cancels every handle in the same turn.
 * - Nothing here returns a promise and nothing waits for an animation to finish.
 * Durations and curves mirror tokens.css (`--motion-*`, `--ease-*`); tests/unit/motion.test.ts
 * fails when they drift.
 */

export const MOTION_MS = {
  down: 60,
  arm: 100,
  receipt: 120,
  topology: 160,
  fork: 180,
  entry: 200,
  card: 220,
} as const;

export const EASE = {
  arrive: "cubic-bezier(.16,1,.3,1)",
  shift: "cubic-bezier(.4,0,.2,1)",
  down: "cubic-bezier(.2,0,0,1)",
} as const;

export interface Recipe {
  readonly keyframes: readonly Keyframe[];
  readonly options: KeyframeAnimationOptions;
}

/** B · a consequential receipt lands: short margin tick, origin centre. */
export const RECEIPT_TICK: Recipe = {
  keyframes: [
    { transform: "scaleY(.55)", opacity: 0.9 },
    { transform: "scaleY(1)", opacity: 0 },
  ],
  options: { duration: MOTION_MS.receipt, easing: EASE.arrive, fill: "none" },
};

/** C · first landing: one 32px alignment rule beside the hook, left origin. */
export const ENTRY_RULE: Recipe = {
  keyframes: [{ transform: "scaleX(.25)" }, { transform: "scaleX(1)" }],
  options: { duration: MOTION_MS.entry, easing: EASE.arrive, fill: "none" },
};

/** C · first fork: the marker inside a 24×16 connector glyph travels stem → elbow → child. */
export const FORK_CONNECTOR: Recipe = {
  keyframes: [
    { transform: "translate(4px, 4px)", offset: 0 },
    { transform: "translate(10px, 4px)", offset: 0.55 },
    { transform: "translate(16px, 8px)", offset: 1 },
  ],
  options: { duration: MOTION_MS.fork, easing: EASE.shift, fill: "none" },
};

/** C · first evidenced bottleneck shift: old contour out, new contour in, starts 20 ms apart. */
export const CONTOUR_OUT: Recipe = {
  keyframes: [{ opacity: 1 }, { opacity: 0 }],
  options: { duration: MOTION_MS.topology - 20, easing: EASE.shift, fill: "none" },
};
export const CONTOUR_IN: Recipe = {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
  options: { duration: MOTION_MS.topology - 20, delay: 20, easing: EASE.shift, fill: "none" },
};

/** C · first card preview: one page-edge overlay, then a second edge accent from 120 ms. */
export const CARD_EDGE: Recipe = {
  keyframes: [
    { transform: "translateY(6px)", opacity: 0.65 },
    { transform: "translateY(0)", opacity: 0 },
  ],
  options: { duration: MOTION_MS.card, easing: EASE.arrive, fill: "none" },
};
export const CARD_ACCENT: Recipe = {
  keyframes: [{ opacity: 0.65 }, { opacity: 0 }],
  options: { duration: MOTION_MS.card - 120, delay: 120, easing: EASE.arrive, fill: "none" },
};

/** The part of a running Web Animation the runtime uses. `Animation` satisfies it. */
export interface MotionHandle {
  cancel(): void;
  finish(): void;
  addEventListener(type: "finish" | "cancel", listener: () => void): void;
}

/** Anything that may support `animate`. `Element` satisfies it; a missing method means final pose. */
export interface Animatable {
  readonly animate?: (keyframes: Keyframe[], options: KeyframeAnimationOptions) => MotionHandle;
}

interface MotionHost {
  matchMedia(query: string): MediaQueryList;
  addEventListener(type: "beforeprint", listener: () => void): void;
}

const handles = new Map<string, MotionHandle>();
/** Identities whose signature motion already played in this visit (presentation state only). */
const shown = new Set<string>();
let watched: MotionHost | null = null;

function host(): MotionHost | null {
  return typeof window === "undefined" ? null : window;
}

function watch(h: MotionHost): void {
  if (watched === h) return;
  watched = h;
  h.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (event) => {
    if (event.matches) cancelAllMotion();
  });
  h.matchMedia("(forced-colors: active)").addEventListener("change", (event) => {
    if (event.matches) cancelAllMotion();
  });
  h.addEventListener("beforeprint", cancelAllMotion);
}

/** True when optional motion must not run: reduced motion, forced colours or print. */
export function motionSuppressed(): boolean {
  const h = host();
  if (h === null) return true;
  return (
    h.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    h.matchMedia("(forced-colors: active)").matches ||
    h.matchMedia("print").matches
  );
}

/** Cancel the handle for one mark and release it. */
export function cancelMark(key: string): void {
  const running = handles.get(key);
  if (running === undefined) return;
  handles.delete(key);
  running.cancel();
}

/** Cancel every running handle (reduced motion switched on, print, route exit). */
export function cancelAllMotion(): void {
  for (const key of [...handles.keys()]) cancelMark(key);
}

/** Settle one mark at its final pose immediately (focus, click, navigation or re-entry). */
export function settleMark(key: string): void {
  const running = handles.get(key);
  if (running === undefined) return;
  handles.delete(key);
  running.finish();
}

/** Number of live handles. Used by tests to prove handles never accumulate. */
export function liveHandleCount(): number {
  return handles.size;
}

/**
 * Play one recipe on one inert element under one mark key. Returns nothing; callers never
 * wait. The element's own CSS must already show the final pose.
 */
export function playMark(key: string, element: Animatable | null, recipe: Recipe): void {
  cancelMark(key);
  const h = host();
  if (element === null || h === null || motionSuppressed()) return;
  const animate = element.animate;
  if (typeof animate !== "function") return;
  watch(h);
  const animation = animate.call(element, [...recipe.keyframes], recipe.options);
  handles.set(key, animation);
  const release = (): void => {
    if (handles.get(key) === animation) handles.delete(key);
  };
  animation.addEventListener("finish", release);
  animation.addEventListener("cancel", release);
}

/**
 * Play a signature recipe once per identity in this visit. A repeated intent or a reopened
 * receipt stays quiet (06b §3 Principle #20 register).
 */
export function playOnce(identity: string, key: string, element: Animatable | null, recipe: Recipe): void {
  if (shown.has(identity)) return;
  shown.add(identity);
  playMark(key, element, recipe);
}

/** Forget which signature motions were shown. Tests and an explicit new visit use this. */
export function resetShownMotion(): void {
  shown.clear();
}
