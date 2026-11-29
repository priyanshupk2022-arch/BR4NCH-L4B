/**
 * Principle #20 motion runtime (06b §3) with a scripted host: one handle per mark, cancel on
 * re-entry, reduced motion at start and mid-animation, print, a missing Element.animate and
 * once-per-identity signature motion. No promise is returned and nothing waits.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  CARD_EDGE,
  CONTOUR_IN,
  ENTRY_RULE,
  FORK_CONNECTOR,
  RECEIPT_TICK,
  cancelAllMotion,
  liveHandleCount,
  motionSuppressed,
  playMark,
  playOnce,
  resetShownMotion,
  settleMark,
} from "../../packages/branchlab-core/src/ui/motion.ts";

class FakeAnimation extends EventTarget {
  cancelled = false;
  finished = false;
  constructor(readonly keyframes: readonly Keyframe[], readonly options: KeyframeAnimationOptions) {
    super();
  }
  cancel(): void {
    this.cancelled = true;
    this.dispatchEvent(new Event("cancel"));
  }
  finish(): void {
    this.finished = true;
    this.dispatchEvent(new Event("finish"));
  }
}

class FakeQuery extends EventTarget {
  constructor(public matches: boolean) {
    super();
  }
  flip(matches: boolean): void {
    this.matches = matches;
    const event = new Event("change");
    Object.defineProperty(event, "matches", { value: matches });
    this.dispatchEvent(event);
  }
}

interface FakeHost {
  queries: Map<string, FakeQuery>;
  listeners: Map<string, () => void>;
  matchMedia(query: string): FakeQuery;
  addEventListener(type: string, fn: () => void): void;
}

function makeHost(): FakeHost {
  const host: FakeHost = {
    queries: new Map(),
    listeners: new Map(),
    matchMedia(query: string) {
      let q = host.queries.get(query);
      if (q === undefined) {
        q = new FakeQuery(false);
        host.queries.set(query, q);
      }
      return q;
    },
    addEventListener(type: string, fn: () => void) {
      host.listeners.set(type, fn);
    },
  };
  return host;
}

function makeElement() {
  const calls: FakeAnimation[] = [];
  const element = {
    animate(keyframes: Keyframe[], options: KeyframeAnimationOptions) {
      const a = new FakeAnimation(keyframes, options);
      calls.push(a);
      return a;
    },
  };
  return { element, calls };
}

let host: FakeHost;
beforeEach(() => {
  host = makeHost();
  Object.defineProperty(globalThis, "window", { value: host, configurable: true, writable: true });
  resetShownMotion();
});
afterEach(() => {
  cancelAllMotion();
  Reflect.deleteProperty(globalThis, "window");
});

describe("recipes match the 06b §3 choreography register", () => {
  it("uses the named properties, durations and curves", () => {
    expect(RECEIPT_TICK.options).toMatchObject({ duration: 120, easing: "cubic-bezier(.16,1,.3,1)" });
    expect(RECEIPT_TICK.keyframes).toEqual([
      { transform: "scaleY(.55)", opacity: 0.9 },
      { transform: "scaleY(1)", opacity: 0 },
    ]);
    expect(ENTRY_RULE.options).toMatchObject({ duration: 200 });
    expect(FORK_CONNECTOR.options).toMatchObject({ duration: 180, easing: "cubic-bezier(.4,0,.2,1)" });
    expect(FORK_CONNECTOR.keyframes.map((k) => k.offset)).toEqual([0, 0.55, 1]);
    expect(CONTOUR_IN.options).toMatchObject({ delay: 20, duration: 140 });
    expect(CARD_EDGE.options).toMatchObject({ duration: 220 });
    for (const recipe of [RECEIPT_TICK, ENTRY_RULE, FORK_CONNECTOR, CARD_EDGE]) {
      for (const frame of recipe.keyframes) {
        for (const key of Object.keys(frame)) expect(["transform", "opacity", "offset"]).toContain(key);
      }
    }
  });
});

describe("motion runtime", () => {
  it("returns nothing a caller could await", () => {
    const { element } = makeElement();
    expect(playMark("a", element, RECEIPT_TICK)).toBeUndefined();
  });

  it("keeps one handle per mark and cancels the previous one on re-entry", () => {
    const { element, calls } = makeElement();
    playMark("tick", element, RECEIPT_TICK);
    playMark("tick", element, RECEIPT_TICK);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.cancelled).toBe(true);
    expect(liveHandleCount()).toBe(1);
    for (let i = 0; i < 50; i += 1) playMark("tick", element, RECEIPT_TICK);
    expect(liveHandleCount()).toBe(1);
  });

  it("releases a handle when it finishes and when it is settled", () => {
    const { element, calls } = makeElement();
    playMark("a", element, RECEIPT_TICK);
    calls[0]?.finish();
    expect(liveHandleCount()).toBe(0);
    playMark("b", element, ENTRY_RULE);
    settleMark("b");
    expect(calls[1]?.finished).toBe(true);
    expect(liveHandleCount()).toBe(0);
  });

  it("does not animate under reduced motion, forced colours or print", () => {
    const { element, calls } = makeElement();
    for (const query of ["(prefers-reduced-motion: reduce)", "(forced-colors: active)", "print"]) {
      host.matchMedia(query).matches = true;
      expect(motionSuppressed()).toBe(true);
      playMark("x", element, RECEIPT_TICK);
      host.matchMedia(query).matches = false;
    }
    expect(calls).toHaveLength(0);
  });

  it("cancels every running handle in the same turn when reduced motion switches on", () => {
    const { element, calls } = makeElement();
    playMark("a", element, RECEIPT_TICK);
    playMark("b", element, CARD_EDGE);
    expect(liveHandleCount()).toBe(2);
    host.matchMedia("(prefers-reduced-motion: reduce)").flip(true);
    expect(liveHandleCount()).toBe(0);
    expect(calls.every((c) => c.cancelled)).toBe(true);
  });

  it("cancels on print", () => {
    const { element } = makeElement();
    playMark("a", element, RECEIPT_TICK);
    host.listeners.get("beforeprint")?.();
    expect(liveHandleCount()).toBe(0);
  });

  it("gives the final pose with no error when Element.animate is missing", () => {
    const bare = {};
    expect(() => playMark("a", bare, RECEIPT_TICK)).not.toThrow();
    expect(liveHandleCount()).toBe(0);
    expect(() => playMark("b", null, RECEIPT_TICK)).not.toThrow();
  });

  it("plays a signature recipe once per identity in a visit", () => {
    const { element, calls } = makeElement();
    playOnce("receipt-1", "tick", element, RECEIPT_TICK);
    playOnce("receipt-1", "tick", element, RECEIPT_TICK);
    playOnce("receipt-2", "tick", element, RECEIPT_TICK);
    expect(calls).toHaveLength(2);
  });
});
