/**
 * Optional game micro-sounds, synthesized with the Web Audio API. No audio files, no network.
 * Off by default and held only in memory for this page. The AudioContext is created or resumed
 * inside the click that turns sound on, and cues only play from user gestures after that.
 * Nothing here touches engine state, storage or focus, and nothing returns a promise to wait on.
 */

export type Cue = "click" | "fork" | "alert" | "victory";

interface Tone {
  readonly freq: number;
  readonly to?: number;
  readonly at: number;
  readonly dur: number;
  readonly gain: number;
  readonly type: OscillatorType;
}

const CUES: Readonly<Record<Cue, readonly Tone[]>> = {
  click: [{ freq: 880, to: 620, at: 0, dur: 0.045, gain: 0.05, type: "triangle" }],
  fork: [
    { freq: 300, to: 1200, at: 0, dur: 0.18, gain: 0.05, type: "sine" },
    { freq: 1318.5, at: 0.14, dur: 0.22, gain: 0.04, type: "triangle" },
    { freq: 1760, at: 0.2, dur: 0.26, gain: 0.03, type: "sine" },
  ],
  alert: [
    { freq: 440, at: 0, dur: 0.09, gain: 0.05, type: "square" },
    { freq: 349.2, at: 0.1, dur: 0.12, gain: 0.04, type: "square" },
  ],
  victory: [
    { freq: 523.3, at: 0, dur: 0.5, gain: 0.04, type: "triangle" },
    { freq: 659.3, at: 0.08, dur: 0.46, gain: 0.035, type: "triangle" },
    { freq: 784, at: 0.16, dur: 0.42, gain: 0.035, type: "triangle" },
    { freq: 1046.5, at: 0.24, dur: 0.5, gain: 0.03, type: "sine" },
  ],
};

let context: AudioContext | null = null;
let enabled = false;
const listeners = new Set<() => void>();

export function soundEnabled(): boolean {
  return enabled;
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Turn sound on or off. Call from a click handler so the browser allows audio to start. */
export function setSoundEnabled(on: boolean): void {
  if (on && typeof window !== "undefined" && typeof window.AudioContext === "function") {
    context ??= new window.AudioContext();
    if (context.state === "suspended") {
      context.resume().catch((error: unknown) => {
        enabled = false;
        listeners.forEach((l) => l());
        console.info(`Sound stays off: the browser refused audio (${error instanceof Error ? error.message : String(error)}).`);
      });
    }
    enabled = true;
  } else {
    enabled = false;
  }
  listeners.forEach((l) => l());
}

/** True when this browser can synthesize sound at all. */
export function soundSupported(): boolean {
  return typeof window !== "undefined" && typeof window.AudioContext === "function";
}

/** Play one short synthesized cue. Silent when sound is off or unsupported. */
export function playCue(cue: Cue): void {
  if (!enabled || context === null || context.state !== "running") return;
  const now = context.currentTime;
  for (const t of CUES[cue]) {
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = t.type;
    osc.frequency.setValueAtTime(t.freq, now + t.at);
    if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(t.to, now + t.at + t.dur);
    amp.gain.setValueAtTime(0.0001, now + t.at);
    amp.gain.exponentialRampToValueAtTime(t.gain, now + t.at + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + t.at + t.dur);
    osc.connect(amp).connect(context.destination);
    osc.start(now + t.at);
    osc.stop(now + t.at + t.dur + 0.02);
  }
}

/** The cue a clicked control asks for: its nearest `data-sfx`, else a plain click for buttons. */
export function cueFor(target: EventTarget | null): Cue | null {
  if (!(target instanceof Element)) return null;
  const tagged = target.closest("[data-sfx]")?.getAttribute("data-sfx");
  if (tagged === "click" || tagged === "fork" || tagged === "alert" || tagged === "victory") return tagged;
  if (target.closest("button:not([disabled]):not([aria-disabled='true']), .bl-button, [role='treeitem'], .bl-seat") !== null) return "click";
  return null;
}
