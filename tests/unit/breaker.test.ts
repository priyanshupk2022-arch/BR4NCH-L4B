/** 03 §4 optional service state machine: deadline, circuit, limits and manual half-open only. */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CapabilityBreaker } from "../../packages/branchlab-core/src/adapters/breaker.ts";
import type { Exchange } from "../../packages/branchlab-core/src/adapters/breaker.ts";

let clock = 0;
const now = () => clock;
const ok = (body: unknown = { ok: true }): Promise<Exchange> => Promise.resolve({ status: 200, body, retryAfter: null });
const status = (s: number, retryAfter: string | null = null, code = "x"): Promise<Exchange> => Promise.resolve({ status: s, body: { ok: false, error: { code, message: "m" } }, retryAfter });
const accept = (b: unknown) => b;

beforeEach(() => {
  clock = 1_000_000;
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("CapabilityBreaker", () => {
  test("an unconfigured capability never sends", async () => {
    const send = vi.fn(() => ok());
    const b = new CapabilityBreaker("share", false, now);
    expect(await b.run(true, send, accept)).toEqual({ kind: "unconfigured" });
    expect(send).not.toHaveBeenCalled();
    expect(b.state().kind).toBe("unconfigured");
  });

  test("the first transport failure opens the circuit for 60 s, then doubles to at most 10 min", async () => {
    const b = new CapabilityBreaker("share", true, now);
    const cooldowns: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const r = await b.run(true, () => Promise.reject(new TypeError("Failed to fetch")), accept);
      expect(r.kind).toBe("unavailable");
      const s = b.state();
      if (s.kind !== "unavailable") throw new Error(s.kind);
      cooldowns.push(s.until - clock);
      clock = s.until;
      expect(b.state()).toEqual({ kind: "probe", limited: false });
    }
    expect(cooldowns).toEqual([60_000, 120_000, 240_000, 480_000, 600_000, 600_000]);
  });

  test("during a cooldown requests are refused without sending; afterwards only a manual request may probe", async () => {
    const b = new CapabilityBreaker("benchmark", true, now);
    await b.run(true, () => status(503), accept);
    const send = vi.fn(() => ok());
    expect((await b.run(true, send, accept)).kind).toBe("refused");
    clock += 60_000;
    expect((await b.run(false, send, accept)).kind).toBe("refused");
    expect(send).not.toHaveBeenCalled();
    expect((await b.run(true, send, accept)).kind).toBe("ok");
    expect(b.state().kind).toBe("ready");
  });

  test("429 observes Retry-After with a 60 s minimum and keeps content errors from tripping", async () => {
    const b = new CapabilityBreaker("share", true, now);
    const r = await b.run(true, () => status(429, "5"), accept);
    expect(r).toEqual({ kind: "limited", until: clock + 60_000, message: "Limit reached" });
    clock += 60_000;
    await b.run(true, () => ok(), accept);
    const long = await b.run(true, () => status(429, "600"), accept);
    expect(long.kind === "limited" && long.until - clock).toBe(600_000);
    clock += 600_000;
    const missing = await b.run(true, () => status(404, null, "missing"), accept);
    expect(missing).toEqual({ kind: "content", status: 404, code: "missing", message: "m" });
    expect(b.state().kind).toBe("ready");
  });

  test("a silent service aborts at the 4 s deadline and the fallback is visible before 5 s", async () => {
    const b = new CapabilityBreaker("share", true, now);
    let aborted = -1;
    const hang = (signal: AbortSignal) => new Promise<Exchange>((_, reject) => {
      signal.addEventListener("abort", () => {
        aborted = clock;
        reject(new DOMException("aborted", "AbortError"));
      });
    });
    const started = clock;
    const pending = b.run(true, hang, accept);
    expect(b.state().kind).toBe("pending");
    clock += 4000;
    await vi.advanceTimersByTimeAsync(4000);
    const r = await pending;
    expect(r.kind).toBe("unavailable");
    expect(aborted - started).toBe(4000);
    expect(aborted - started).toBeLessThan(5000);
  });

  test("a response for an abandoned attempt is ignored", async () => {
    const b = new CapabilityBreaker("share", true, now);
    let release: (e: Exchange) => void = () => undefined;
    const pending = b.run(true, () => new Promise<Exchange>((r) => { release = r; }), accept);
    b.abandon();
    release({ status: 200, body: { late: true }, retryAfter: null });
    expect(await pending).toEqual({ kind: "abandoned" });
    expect(b.state().kind).toBe("ready");
  });

  test("a response after the absolute deadline (a resumed background tab) counts as no response", async () => {
    const b = new CapabilityBreaker("share", true, now);
    const r = await b.run(true, () => {
      clock += 4001;
      return ok();
    }, accept);
    expect(r.kind).toBe("unavailable");
  });

  test("a paused project is named only when the service says so", async () => {
    const b = new CapabilityBreaker("share", true, now);
    const r = await b.run(true, () => status(503, null, "paused"), accept);
    expect(r).toEqual({ kind: "unavailable", paused: true, message: "Share service paused" });
    clock += 60_000;
    const g = await b.run(true, () => status(502), accept);
    expect(g).toEqual({ kind: "unavailable", paused: false, message: "Share service unavailable" });
  });
});
