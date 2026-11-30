/**
 * `npm run test:frames` (V2 frame budget, 07 M6): 60 s of reference war-room interactions in
 * desktop Chromium at 1280×800 while the page records long tasks, event-handler processing time
 * and animation-frame intervals; then the same input sequence with motion on and off must reach
 * the same head digest. Host and throttle are recorded in the log. The 4× throttled reference
 * device run is a separate V2 evidence receipt (M8/M9).
 */
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { changeDeck, chip, evidenceForRollback, expectClock, head, investigate, openWarRoom, reviewRollback, waitSeconds } from "./support.ts";

interface Metrics {
  readonly longTasks: readonly number[];
  readonly processing: readonly number[];
  readonly frames: readonly number[];
}

async function instrument(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const longTasks: number[] = [];
    const processing: number[] = [];
    const frames: number[] = [];
    Reflect.set(globalThis, "__frames", { longTasks, processing, frames, on: false });
    new PerformanceObserver((list) => {
      const state = Reflect.get(globalThis, "__frames") as { on: boolean };
      if (state.on) for (const e of list.getEntries()) longTasks.push(e.duration);
    }).observe({ type: "longtask", buffered: false });
    new PerformanceObserver((list) => {
      const state = Reflect.get(globalThis, "__frames") as { on: boolean };
      if (!state.on) return;
      for (const e of list.getEntries() as PerformanceEventTiming[]) processing.push(e.processingEnd - e.processingStart);
    }).observe({ type: "event", durationThreshold: 16, buffered: false } as PerformanceObserverInit);
    let last = 0;
    const tick = (t: number) => {
      const state = Reflect.get(globalThis, "__frames") as { on: boolean };
      if (state.on && last !== 0) frames.push(t - last);
      last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function setRecording(page: Page, on: boolean): Promise<void> {
  await page.evaluate((v) => Reflect.set(Reflect.get(globalThis, "__frames") as object, "on", v), on);
}

async function metrics(page: Page): Promise<Metrics> {
  return page.evaluate(() => {
    const m = Reflect.get(globalThis, "__frames") as { longTasks: number[]; processing: number[]; frames: number[] };
    return { longTasks: [...m.longTasks], processing: [...m.processing], frames: [...m.frames] };
  });
}

function p95(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
}

/** One reference round: read, type, browse, review and cancel, probe, change, wait. */
async function round(page: Page): Promise<void> {
  await investigate(page);
  const terminal = page.locator("#terminal");
  await terminal.fill("");
  await terminal.pressSequentially("statuz checkout");
  await terminal.press("ArrowDown");
  await terminal.press("Enter");
  await terminal.press("Escape");
  await terminal.fill("");
  await page.getByText(/^Command catalogue/).click();
  await page.getByText(/^Command catalogue/).click();
  await chip(page, "status checkout").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await changeDeck(page);
  const review = page.getByRole("button", { name: /^Review / }).and(page.locator(":enabled")).first();
  await review.click();
  await page.keyboard.press("Escape");
  await investigate(page);
}

test("60 s of reference interactions: no task over 50 ms, p95 handler ≤ 10 ms, p95 frame interval ≤ 17 ms", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await instrument(page);
  await openWarRoom(page);
  await setRecording(page, true);
  const started = Date.now();
  let rounds = 0;
  let paid = 0;
  while (Date.now() - started < 60_000) {
    await round(page);
    // A paid probe or wait every round, starting a fresh root at 0:00 before the horizon.
    const t = await page.locator(".bl-hud__clock .bl-clock .bl-state__word").innerText();
    if (Number(t.split(":")[0]) >= 18) {
      await setRecording(page, false);
      await openWarRoom(page);
      await setRecording(page, true);
    } else {
      const before = await head(page);
      await chip(page, "status checkout").click();
      await expect.poll(() => head(page)).not.toBe(before);
      paid += 1;
    }
    rounds += 1;
  }
  await setRecording(page, false);
  const m = await metrics(page);
  const report = {
    host: `${process.platform} ${process.arch}`,
    browser: page.context().browser()?.version() ?? "unknown",
    throttle: "none (CI host)",
    rounds,
    paid,
    frames: m.frames.length,
    frameP95: Number(p95(m.frames).toFixed(2)),
    handlerSamples: m.processing.length,
    handlerP95: Number(p95(m.processing).toFixed(2)),
    longTasks: m.longTasks.map((d) => Math.round(d)),
  };
  console.log(`test:frames ${JSON.stringify(report)}`);
  expect(rounds).toBeGreaterThan(10);
  expect(m.frames.length).toBeGreaterThan(600);
  expect(m.longTasks.filter((d) => d > 50)).toEqual([]);
  expect(p95(m.processing)).toBeLessThanOrEqual(10);
  expect(p95(m.frames)).toBeLessThanOrEqual(17);
});

test("motion on and off reach the same head digest for the same inputs", async ({ browser }) => {
  const heads: string[] = [];
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    const context = await browser.newContext({ reducedMotion, viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await openWarRoom(page);
    await evidenceForRollback(page);
    const apply = await reviewRollback(page);
    await apply.click();
    await expectClock(page, "2:00");
    await waitSeconds(page, 60, "3:00");
    heads.push(await head(page));
    await context.close();
  }
  expect(heads[0]).toBe(heads[1]);
  expect(heads[0]?.length).toBe(64);
});
